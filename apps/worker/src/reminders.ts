import {
  advanceDateToOnOrAfter,
  currentTimeInTimezone,
  diffDays,
  formatMoney,
  parseDate,
} from "@cadence/shared";
import { decryptSecretJson } from "./crypto.ts";
import { recordDues } from "./dues.ts";
import { sendMemberReminders } from "./memberEmails.ts";
import { loadShares } from "./members.ts";
import { sendChannelMessage } from "./settings.ts";
import { mapSubscription } from "./subscriptions.ts";
import type { Env, NotificationChannelRow, SubscriptionRow, UserRow } from "./types.ts";

export async function runScheduledReminders(env: Env, now: Date = new Date()): Promise<{
  checkedUsers: number;
  advancedSubs: number;
  sentNotifications: number;
  failedNotifications: number;
}> {
  const usersRes = await env.DB.prepare(`SELECT * FROM users`).all<UserRow>();
  const users = usersRes.results ?? [];

  let advancedSubs = 0;
  let sentNotifications = 0;
  let failedNotifications = 0;

  // The cron fires every minute so custom send times are exact. Housekeeping only needs each quarter hour.
  const quarterHour = now.getUTCMinutes() % 15 === 0;
  const nowSec = Math.floor(now.getTime() / 1000);
  if (quarterHour) {
    await env.DB.prepare(`DELETE FROM sessions WHERE expires_at < ?`).bind(nowSec).run();
    await env.DB.prepare(`DELETE FROM oauth_codes WHERE expires_at < ?`).bind(nowSec).run();
    await env.DB.prepare(`DELETE FROM gcal_oauth_states WHERE expires_at < ?`).bind(nowSec).run();
  }

  for (const user of users) {
    const local = currentTimeInTimezone(user.timezone, now);

    // Reminders go out from the chosen minute, with 15 minutes of slack for a missed run.
    const userMinutes = user.reminder_hour * 60 + user.reminder_minute;
    const localMinutes = local.hour * 60 + local.minute;
    const sendingNow = localMinutes >= userMinutes && localMinutes < userMinutes + 15;
    if (!sendingNow && !quarterHour) continue;

    // 1. Auto-advance overdue active/trial autoRenew subscriptions
    const subsRes = await env.DB.prepare(
      `SELECT * FROM subscriptions WHERE user_id = ? AND status IN ('active', 'trial')`,
    )
      .bind(user.id)
      .all<SubscriptionRow>();
    const subs = (subsRes.results ?? []).map(mapSubscription);

    for (const sub of subs) {
      if (sub.autoRenew && sub.nextRenewalDate < local.date) {
        const nextDate = advanceDateToOnOrAfter(
          sub.nextRenewalDate,
          local.date,
          sub.billingCycle,
          sub.intervalDays,
          sub.anchorDay ?? parseDate(sub.nextRenewalDate).day,
        );
        if (nextDate !== sub.nextRenewalDate) {
          await env.DB.prepare(
            `UPDATE subscriptions SET last_paid_date = ?, next_renewal_date = ?, updated_at = ? WHERE id = ?`,
          )
            .bind(sub.nextRenewalDate, nextDate, now.toISOString(), sub.id)
            .run();
          sub.nextRenewalDate = nextDate;
          advancedSubs += 1;
        }
      }
    }

    // 2. Send reminders
    if (!sendingNow) continue;

    const channelsRes = await env.DB.prepare(
      `SELECT * FROM notification_channels WHERE user_id = ? AND enabled = 1`,
    )
      .bind(user.id)
      .all<NotificationChannelRow>();
    // Every built-in email channel mails the same account address, so send through only one.
    const isBuiltInEmail = (ch: NotificationChannelRow) =>
      ch.type === "email" && !ch.config_json.includes('"mode":"custom"');
    const channels = (channelsRes.results ?? []).filter(
      (ch, i, all) => !isBuiltInEmail(ch) || all.findIndex(isBuiltInEmail) === i,
    );
    // Reminders go out on the chosen day before and on the day itself.
    const due = subs
      .map((sub) => ({ sub, daysUntil: diffDays(local.date, sub.nextRenewalDate) }))
      .filter((d) => d.daysUntil === 0 || (d.daysUntil > 0 && d.daysUntil === d.sub.reminderDaysBefore));

    // Record what members owe once a renewal is within its reminder window.
    const coming = subs.filter((sub) => {
      const days = diffDays(local.date, sub.nextRenewalDate);
      return days >= 0 && days <= sub.reminderDaysBefore;
    });
    // Members have their own email, whether or not you have any channels.
    if (coming.length > 0) {
      const shares = await loadShares(env, user.id);
      const upcoming = coming.map((sub) => ({
        sub,
        shares: shares.get(sub.id) ?? [],
        daysUntil: diffDays(local.date, sub.nextRenewalDate),
      }));
      await recordDues(env, user, upcoming, now);
      const memberResult = await sendMemberReminders(env, user, upcoming, now);
      sentNotifications += memberResult.sent;
      failedNotifications += memberResult.failed;
    }

    for (const { sub, daysUntil } of due) {

      const whenLabel = daysUntil === 0 ? "today" : daysUntil === 1 ? "tomorrow" : `in ${daysUntil} days`;
      const subject = `Renewal Reminder: ${sub.name} (${whenLabel})`;
      const message = `${sub.name} renews ${whenLabel} on ${sub.nextRenewalDate} for ${formatMoney(sub.price, sub.currency)} (${sub.paymentMethod}).`;

      for (const ch of channels) {
        const existingLog = await env.DB.prepare(
          `SELECT id FROM notification_logs
           WHERE subscription_id = ? AND channel_id = ? AND renewal_date = ? AND days_before = ?`,
        )
          .bind(sub.id, ch.id, sub.nextRenewalDate, daysUntil)
          .first<{ id: string }>();

        if (existingLog) continue;

        const secrets = await decryptSecretJson(ch.secret_enc, env.ENCRYPTION_KEY);
        try {
          await sendChannelMessage(env, user.email, ch, secrets, subject, message, sub);
          await env.DB.prepare(
            `INSERT INTO notification_logs (id, user_id, subscription_id, channel_id, renewal_date, days_before, status, sent_at)
             VALUES (?, ?, ?, ?, ?, ?, 'sent', ?)`,
          )
            .bind(crypto.randomUUID(), user.id, sub.id, ch.id, sub.nextRenewalDate, daysUntil, now.toISOString())
            .run();
          sentNotifications += 1;
        } catch (err) {
          const errText = err instanceof Error ? err.message : "send error";
          await env.DB.prepare(
            `INSERT INTO notification_logs (id, user_id, subscription_id, channel_id, renewal_date, days_before, status, error_text, sent_at)
             VALUES (?, ?, ?, ?, ?, ?, 'failed', ?, ?)`,
          )
            .bind(crypto.randomUUID(), user.id, sub.id, ch.id, sub.nextRenewalDate, daysUntil, errText, now.toISOString())
            .run();
          failedNotifications += 1;
        }
      }
    }
  }

  return { checkedUsers: users.length, advancedSubs, sentNotifications, failedNotifications };
}
