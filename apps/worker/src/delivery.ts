import { formatLongDay, formatMoney } from "@cadence/shared";
import { decryptSecretJson } from "./crypto.ts";
import { sendMemberExpiry, sendMemberReminder } from "./memberEmails.ts";
import { loadShares } from "./members.ts";
import { sendChannelMessage } from "./settings.ts";
import { mapSubscription } from "./subscriptions.ts";
import type { Env, MemberRow, NotificationChannelRow, SubscriptionRow, UserRow, VaultRow } from "./types.ts";

/** One reminder to send, identified by the log row that claimed it. */
export interface ReminderJob {
  kind: "member" | "channel" | "cancel" | "vault" | "vaultMember";
  logId: string;
}

/** Seconds to wait before each retry; the queue's max_retries matches the length. */
const RETRY_DELAYS = [60, 300, 900, 3600, 3600];

interface LogRow {
  subscription_id: string;
  item_id?: string;
  expires_on?: string;
  channel_id?: string;
  member_id?: string;
  renewal_date?: string;
  cancellation_date?: string;
  days_before: number;
  status: string;
}

const LOG_TABLES: Record<ReminderJob["kind"], string> = {
  member: "member_notification_logs",
  channel: "notification_logs",
  cancel: "cancellation_notification_logs",
  vault: "vault_notification_logs",
  vaultMember: "vault_member_logs",
};
export const logTableFor = (kind: ReminderJob["kind"]) => LOG_TABLES[kind];

const whenLabel = (days: number) => (days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`);

async function deliverVault(env: Env, kind: "vault" | "vaultMember", log: LogRow): Promise<"sent" | "skipped"> {
  const item = await env.DB.prepare(`SELECT * FROM vault_items WHERE id = ?`).bind(log.item_id).first<VaultRow>();
  if (!item || item.expires_on !== log.expires_on) return "skipped";
  const user = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(item.user_id).first<UserRow>();
  if (!user) return "skipped";
  const when = whenLabel(log.days_before);

  if (kind === "vaultMember") {
    const member = await env.DB.prepare(`SELECT * FROM members WHERE id = ? AND email_status = 'confirmed'`)
      .bind(log.member_id)
      .first<MemberRow>();
    if (!member || member.id !== item.member_id) return "skipped";
    return sendMemberExpiry(env, user, member, item, when);
  }

  const channel = await env.DB.prepare(`SELECT * FROM notification_channels WHERE id = ? AND enabled = 1`)
    .bind(log.channel_id)
    .first<NotificationChannelRow>();
  if (!channel) return "skipped";
  await sendChannelMessage(
    env,
    user.email,
    channel,
    await decryptSecretJson(channel.secret_enc, env.ENCRYPTION_KEY),
    `Expiry Reminder: ${item.title} (${when})`,
    `${item.title} expires ${when} on ${item.expires_on}.`,
  );
  return "sent";
}

/**
 * Sends one queued reminder. Everything is read fresh, so a reminder that no longer
 * applies (paused, moved, paid, unsubscribed) is skipped. Throws when sending fails.
 */
async function deliver(env: Env, job: ReminderJob): Promise<"sent" | "skipped" | null> {
  const table = logTableFor(job.kind);
  const log = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(job.logId).first<LogRow>();
  // Gone with its subscription, or already handled by an earlier delivery of this message.
  if (!log || log.status === "sent" || log.status === "skipped") return null;
  if (job.kind === "vault" || job.kind === "vaultMember") return deliverVault(env, job.kind, log);

  const row = await env.DB.prepare(`SELECT * FROM subscriptions WHERE id = ? AND status IN ('active', 'trial')`)
    .bind(log.subscription_id)
    .first<SubscriptionRow>();
  if (!row) return "skipped";
  if (job.kind === "cancel") {
    if (row.cancellation_date !== log.cancellation_date) return "skipped";
  } else if (row.next_renewal_date !== log.renewal_date) {
    return "skipped";
  }
  const sub = mapSubscription(row);
  const user = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(row.user_id).first<UserRow>();
  if (!user) return "skipped";

  if (job.kind === "member") {
    const member = await env.DB.prepare(`SELECT * FROM members WHERE id = ? AND email_status = 'confirmed'`)
      .bind(log.member_id)
      .first<MemberRow>();
    if (!member) return "skipped";
    const shares = (await loadShares(env, user.id)).get(sub.id) ?? [];
    return sendMemberReminder(env, user, member, sub, shares, whenLabel(log.days_before));
  }

  const channel = await env.DB.prepare(`SELECT * FROM notification_channels WHERE id = ? AND enabled = 1`)
    .bind(log.channel_id)
    .first<NotificationChannelRow>();
  if (!channel) return "skipped";
  const when = whenLabel(log.days_before);
  if (job.kind === "cancel") {
    const cancelLink = sub.url ? ` Manage: ${sub.url}` : "";
    await sendChannelMessage(
      env,
      user.email,
      channel,
      await decryptSecretJson(channel.secret_enc, env.ENCRYPTION_KEY),
      `Cancel Reminder: ${sub.name} (${when})`,
      sub.status === "trial"
        ? `Cancel ${sub.name} ${when} (by ${formatLongDay(sub.cancellationDate!)}). The free trial ends on ${formatLongDay(sub.nextRenewalDate)} and you will be charged ${formatMoney(sub.price, sub.currency)}.${cancelLink}`
        : `Cancel ${sub.name} ${when} (by ${formatLongDay(sub.cancellationDate!)}) to avoid the ${formatMoney(sub.price, sub.currency)} renewal on ${formatLongDay(sub.nextRenewalDate)}.${cancelLink}`,
      sub,
    );
    return "sent";
  }
  await sendChannelMessage(
    env,
    user.email,
    channel,
    await decryptSecretJson(channel.secret_enc, env.ENCRYPTION_KEY),
    sub.status === "trial" ? `Free trial ending: ${sub.name} (${when})` : `Renewal Reminder: ${sub.name} (${when})`,
    sub.status === "trial"
      ? `Your ${sub.name} free trial ends ${when} on ${sub.nextRenewalDate}, then ${formatMoney(sub.price, sub.currency)} is charged (${sub.paymentMethod}).`
      : `${sub.name} renews ${when} on ${sub.nextRenewalDate} for ${formatMoney(sub.price, sub.currency)} (${sub.paymentMethod}).`,
    sub,
  );
  return "sent";
}

export async function consumeReminders(batch: MessageBatch<ReminderJob>, env: Env): Promise<void> {
  for (const message of batch.messages) {
    const job = message.body;
    const table = logTableFor(job.kind);
    const record = (status: string, error: string | null) =>
      env.DB.prepare(`UPDATE ${table} SET status = ?, error_text = ?, sent_at = ? WHERE id = ?`)
        .bind(status, error, new Date().toISOString(), job.logId)
        .run();
    try {
      const outcome = await deliver(env, job);
      if (outcome) await record(outcome, null);
      message.ack();
    } catch (err) {
      const text = err instanceof Error ? err.message : "send error";
      console.error("Reminder send failed:", text);
      await record("failed", text);
      message.retry({ delaySeconds: RETRY_DELAYS[message.attempts - 1] ?? 3600 });
    }
  }
}
