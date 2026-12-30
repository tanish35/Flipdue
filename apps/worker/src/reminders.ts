import {
  advanceDateToOnOrAfter,
  currentTimeInTimezone,
  diffDays,
  parseDate,
  percentFor,
  type Subscription,
} from "@cadence/shared";
import { logTableFor, type ReminderJob } from "./delivery.ts";
import { recordDues } from "./dues.ts";
import { loadShares } from "./members.ts";
import { mapSubscription } from "./subscriptions.ts";
import type { Env, MemberRow, NotificationChannelRow, SubscriptionRow, UserRow, VaultRow } from "./types.ts";
import { listVaultRows } from "./vault.ts";

/**
 * The cron's job is only to find what's due. Each reminder is claimed with a `queued`
 * log row, so later runs skip it, and handed to the queue, which sends and retries it.
 */
export async function runScheduledReminders(env: Env, now: Date = new Date()): Promise<{
  checkedUsers: number;
  advancedSubs: number;
  queuedNotifications: number;
}> {
  const usersRes = await env.DB.prepare(`SELECT * FROM users`).all<UserRow>();
  const users = usersRes.results ?? [];

  let advancedSubs = 0;
  let queuedNotifications = 0;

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

    // 0. Auto-resume paused subscriptions whose scheduled resume_date has arrived
    const pausedRes = await env.DB.prepare(
      `SELECT * FROM subscriptions WHERE user_id = ? AND status = 'paused' AND resume_date IS NOT NULL AND resume_date <= ?`,
    )
      .bind(user.id, local.date)
      .all<SubscriptionRow>();
    for (const row of pausedRes.results ?? []) {
      const pSub = mapSubscription(row);
      const nextDate = advanceDateToOnOrAfter(
        pSub.nextRenewalDate < local.date ? pSub.resumeDate ?? local.date : pSub.nextRenewalDate,
        local.date,
        pSub.billingCycle,
        pSub.intervalDays,
        pSub.anchorDay ?? parseDate(pSub.nextRenewalDate).day,
      );
      await env.DB.prepare(
        `UPDATE subscriptions SET status = 'active', paused_at = NULL, resume_date = NULL, next_renewal_date = ?, updated_at = ? WHERE id = ?`,
      )
        .bind(nextDate, now.toISOString(), pSub.id)
        .run();
      advancedSubs += 1;
    }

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
            // A trial that reaches its end date has become a paid subscription.
            `UPDATE subscriptions SET last_paid_date = ?, next_renewal_date = ?, updated_at = ?,
               status = CASE status WHEN 'trial' THEN 'active' ELSE status END WHERE id = ?`,
          )
            .bind(sub.nextRenewalDate, nextDate, now.toISOString(), sub.id)
            .run();
          sub.nextRenewalDate = nextDate;
          if (sub.status === "trial") sub.status = "active";
          advancedSubs += 1;
        }
      }
    }

    // 2. Queue reminders
    if (!sendingNow) continue;

    // Everything within its renewal reminder window.
    const coming = subs
      .map((sub) => ({ sub, daysUntil: diffDays(local.date, sub.nextRenewalDate) }))
      .filter((c) => c.daysUntil >= 0 && c.daysUntil <= c.sub.reminderDaysBefore);

    // Everything within its cancellation reminder window.
    const cancelling = subs
      .filter((sub) => sub.cancellationDate !== null)
      .map((sub) => ({ sub, daysUntil: diffDays(local.date, sub.cancellationDate!) }))
      .filter((c) => c.daysUntil === 0 || c.daysUntil === c.sub.cancellationDaysBefore);

    // Documents and other things that expire: on the chosen day, a week before and on the day.
    const expiring = (await listVaultRows(env, user.id))
      .map((item) => ({ item, daysUntil: diffDays(local.date, item.expires_on) }))
      .filter((e) => [e.item.remind_days_before, 7, 0].includes(e.daysUntil));

    if (coming.length === 0 && cancelling.length === 0 && expiring.length === 0) continue;

    const jobs = [
      ...(coming.length > 0 ? await claimMemberJobs(env, user, coming, now) : []),
      ...(coming.length > 0 ? await claimChannelJobs(env, user, coming, now) : []),
      ...(cancelling.length > 0 ? await claimCancellationJobs(env, user, cancelling, now) : []),
      ...(expiring.length > 0 ? await claimVaultJobs(env, user, expiring, now) : []),
    ];
    queuedNotifications += await enqueue(env, jobs);
  }

  return { checkedUsers: users.length, advancedSubs, queuedNotifications };
}

type Coming = Array<{ sub: Subscription; daysUntil: number }>;

/** Members hear once as soon as a renewal is within its window, and again on the day. */
async function claimMemberJobs(env: Env, user: UserRow, coming: Coming, now: Date): Promise<ReminderJob[]> {
  const shares = await loadShares(env, user.id);
  const upcoming = coming.map((c) => ({ ...c, shares: shares.get(c.sub.id) ?? [] }));
  await recordDues(env, user, upcoming, now);
  if (!env.RESEND_API_KEY?.trim()) return [];

  const members = await env.DB.prepare(`SELECT * FROM members WHERE user_id = ? AND email_status = 'confirmed'`)
    .bind(user.id)
    .all<MemberRow>();

  const jobs: ReminderJob[] = [];
  for (const member of members.results ?? []) {
    for (const { sub, shares: split, daysUntil } of upcoming) {
      if (!percentFor(split, member.id)) continue;
      const id = crypto.randomUUID();
      // Before the day, any earlier email about this renewal is enough.
      const claimed = await env.DB.prepare(
        `INSERT OR IGNORE INTO member_notification_logs (id, member_id, subscription_id, renewal_date, days_before, status, sent_at)
         SELECT ?, ?, ?, ?, ?, 'queued', ?
         WHERE NOT EXISTS (SELECT 1 FROM member_notification_logs
           WHERE member_id = ? AND subscription_id = ? AND renewal_date = ? AND (? > 0 OR days_before = 0))`,
      )
        .bind(id, member.id, sub.id, sub.nextRenewalDate, daysUntil, now.toISOString(), member.id, sub.id, sub.nextRenewalDate, daysUntil)
        .run();
      if (claimed.meta.changes) jobs.push({ kind: "member", logId: id });
    }
  }
  return jobs;
}

async function ownChannels(env: Env, userId: string): Promise<NotificationChannelRow[]> {
  const res = await env.DB.prepare(`SELECT * FROM notification_channels WHERE user_id = ? AND enabled = 1`)
    .bind(userId)
    .all<NotificationChannelRow>();
  // Every built-in email channel mails the same account address, so send through only one.
  const isBuiltInEmail = (ch: NotificationChannelRow) =>
    ch.type === "email" && !ch.config_json.includes('"mode":"custom"');
  return (res.results ?? []).filter((ch, i, all) => !isBuiltInEmail(ch) || all.findIndex(isBuiltInEmail) === i);
}

/** Your own channels hear on the chosen day before and on the day itself. */
async function claimChannelJobs(env: Env, user: UserRow, coming: Coming, now: Date): Promise<ReminderJob[]> {
  const due = coming.filter((c) => c.daysUntil === 0 || c.daysUntil === c.sub.reminderDaysBefore);
  if (due.length === 0) return [];

  const channels = await ownChannels(env, user.id);

  const jobs: ReminderJob[] = [];
  for (const { sub, daysUntil } of due) {
    for (const ch of channels) {
      const id = crypto.randomUUID();
      const claimed = await env.DB.prepare(
        `INSERT OR IGNORE INTO notification_logs (id, user_id, subscription_id, channel_id, renewal_date, days_before, status, sent_at)
         VALUES (?, ?, ?, ?, ?, ?, 'queued', ?)`,
      )
        .bind(id, user.id, sub.id, ch.id, sub.nextRenewalDate, daysUntil, now.toISOString())
        .run();
      if (claimed.meta.changes) jobs.push({ kind: "channel", logId: id });
    }
  }
  return jobs;
}

async function claimCancellationJobs(env: Env, user: UserRow, cancelling: Coming, now: Date): Promise<ReminderJob[]> {
  const channels = await ownChannels(env, user.id);

  const jobs: ReminderJob[] = [];
  for (const { sub, daysUntil } of cancelling) {
    if (!sub.cancellationDate) continue;
    for (const ch of channels) {
      const id = crypto.randomUUID();
      const claimed = await env.DB.prepare(
        `INSERT OR IGNORE INTO cancellation_notification_logs (id, user_id, subscription_id, channel_id, cancellation_date, days_before, status, sent_at)
         VALUES (?, ?, ?, ?, ?, ?, 'queued', ?)`,
      )
        .bind(id, user.id, sub.id, ch.id, sub.cancellationDate, daysUntil, now.toISOString())
        .run();
      if (claimed.meta.changes) jobs.push({ kind: "cancel", logId: id });
    }
  }
  return jobs;
}

async function claimVaultJobs(
  env: Env,
  user: UserRow,
  expiring: Array<{ item: VaultRow; daysUntil: number }>,
  now: Date,
): Promise<ReminderJob[]> {
  const channels = await ownChannels(env, user.id);
  const jobs: ReminderJob[] = [];
  for (const { item, daysUntil } of expiring) {
    for (const ch of channels) {
      const id = crypto.randomUUID();
      const claimed = await env.DB.prepare(
        `INSERT OR IGNORE INTO vault_notification_logs (id, user_id, item_id, channel_id, expires_on, days_before, status, sent_at)
         VALUES (?, ?, ?, ?, ?, ?, 'queued', ?)`,
      )
        .bind(id, user.id, item.id, ch.id, item.expires_on, daysUntil, now.toISOString())
        .run();
      if (claimed.meta.changes) jobs.push({ kind: "vault", logId: id });
    }
    // The member it belongs to hears too, if they've confirmed their address.
    if (!item.member_id || !env.RESEND_API_KEY?.trim()) continue;
    const id = crypto.randomUUID();
    const claimed = await env.DB.prepare(
      `INSERT OR IGNORE INTO vault_member_logs (id, item_id, member_id, expires_on, days_before, status, sent_at)
       SELECT ?, ?, m.id, ?, ?, 'queued', ? FROM members m WHERE m.id = ? AND m.email_status = 'confirmed'`,
    )
      .bind(id, item.id, item.expires_on, daysUntil, now.toISOString(), item.member_id)
      .run();
    if (claimed.meta.changes) jobs.push({ kind: "vaultMember", logId: id });
  }
  return jobs;
}

async function enqueue(env: Env, jobs: ReminderJob[]): Promise<number> {
  for (let i = 0; i < jobs.length; i += 100) {
    const batch = jobs.slice(i, i + 100);
    try {
      await env.REMINDERS.sendBatch(batch.map((body) => ({ body })));
    } catch (err) {
      // Give up the claims not yet queued, so the next run picks them up.
      for (const job of jobs.slice(i)) {
        const table = logTableFor(job.kind);
        await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(job.logId).run();
      }
      throw err;
    }
  }
  return jobs.length;
}
