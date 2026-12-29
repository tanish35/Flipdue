import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { ReminderJob } from "./delivery.ts";
import { handleIcsFeed } from "./ics.ts";
import { runScheduledReminders } from "./reminders.ts";
import { handleUpdateSubscription } from "./subscriptions.ts";
import { addSub, consume, fakeMessage, realFetch, req, setup } from "./testSupport.ts";

afterEach(() => {
  globalThis.fetch = realFetch;
});

async function setupWithChannel() {
  const t = await setup();
  await t.env.DB.prepare(
    `INSERT INTO notification_channels (id, user_id, type, label, config_json, secret_enc, created_at, updated_at)
     VALUES ('c1', 'u1', 'email', 'Email', '{}', NULL, 'x', 'x')`,
  ).run();
  return t;
}

describe("cancellation reminders", () => {
  it("stores, updates, and clears cancellationDate and cancellationDaysBefore", async () => {
    const { env, user } = await setup();
    const created = await addSub(env, user, {
      name: "Adobe CC",
      nextRenewalDate: "2027-01-20",
      cancellationDate: "2027-01-15",
      cancellationDaysBefore: 2,
    });
    assert.equal(created.status, 201);
    assert.equal(created.subscription.cancellationDate, "2027-01-15");
    assert.equal(created.subscription.cancellationDaysBefore, 2);

    const updatedRes = await handleUpdateSubscription(
      req({ cancellationDate: null }),
      env,
      user,
      created.subscription.id,
    );
    const updated = (await updatedRes.json()) as any;
    assert.equal(updatedRes.status, 200);
    assert.equal(updated.subscription.cancellationDate, null);
  });

  it("rejects an invalid cancellationDate", async () => {
    const { env, user } = await setup();
    const created = await addSub(env, user, { cancellationDate: "2027-02-30" });
    assert.equal(created.status, 400);
  });

  it("queues cancellation reminders on lead day and on the cancel date, once each", async () => {
    const { env, user, sent } = await setupWithChannel();
    await addSub(env, user, {
      name: "Trial App",
      nextRenewalDate: "2027-01-25",
      reminderDaysBefore: 1,
      cancellationDate: "2027-01-12",
      cancellationDaysBefore: 2,
      url: "https://example.com/cancel",
    });

    // Lead day: 2027-01-10 (2 days before cancel date 2027-01-12)
    await runScheduledReminders(env, new Date("2027-01-10T09:05:00Z"));
    await runScheduledReminders(env, new Date("2027-01-10T09:06:00Z"));
    assert.equal(sent.length, 1);
    assert.match(sent[0]!.subject, /Cancel Reminder: Trial App \(in 2 days\)/);
    assert.match(sent[0]!.text, /https:\/\/example\.com\/cancel/);

    // Cancel day: 2027-01-12
    await runScheduledReminders(env, new Date("2027-01-12T09:05:00Z"));
    assert.equal(sent.length, 2);
    assert.match(sent[1]!.subject, /Cancel Reminder: Trial App \(today\)/);
  });

  it("skips a queued cancellation reminder if the date changed or sub was canceled", async () => {
    const { env, user, sent } = await setupWithChannel();
    const { subscription } = await addSub(env, user, {
      name: "Gym",
      nextRenewalDate: "2027-01-25",
      cancellationDate: "2027-01-12",
      cancellationDaysBefore: 0,
    });

    const jobs: ReminderJob[] = [];
    env.REMINDERS = {
      sendBatch: async (batch: Iterable<{ body: ReminderJob }>) => void jobs.push(...[...batch].map((m) => m.body)),
    } as unknown as Queue;

    await runScheduledReminders(env, new Date("2027-01-12T09:05:00Z"));
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0]!.kind, "cancel");

    await env.DB.prepare(`UPDATE subscriptions SET status = 'canceled' WHERE id = ?`).bind(subscription.id).run();
    await consume(env, fakeMessage(jobs[0]!));
    assert.equal(sent.length, 0);

    const log = await env.DB.prepare(`SELECT status FROM cancellation_notification_logs`).first<{ status: string }>();
    assert.equal(log?.status, "skipped");
  });

  it("includes a Cancel VEVENT with VALARM in the ICS feed", async () => {
    const { env, user } = await setup();
    await addSub(env, user, {
      name: "Cloud Box",
      nextRenewalDate: "2027-01-25",
      cancellationDate: "2027-01-20",
      cancellationDaysBefore: 3,
      url: "https://cloudbox.example/billing",
    });

    const res = await handleIcsFeed(new Request("https://flipdue.test/calendar/ics-u1.ics"), env, user.ics_token);
    assert.equal(res.status, 200);
    const ics = await res.text();
    assert.match(ics, /SUMMARY:Cancel Cloud Box/);
    assert.match(ics, /DTSTART;VALUE=DATE:20270120/);
    assert.match(ics, /TRIGGER:-PT63H/); // 9 AM, three days before
  });
});

describe("free trials", () => {
  it("warns before the charge, then becomes a paid subscription", async () => {
    const { env, user, sent } = await setupWithChannel();
    await addSub(env, user, { name: "Canva", status: "trial", nextRenewalDate: "2027-01-10", reminderDaysBefore: 1 });

    await runScheduledReminders(env, new Date("2027-01-09T09:05:00Z"));
    assert.match(sent[0]!.subject, /Free trial ending: Canva/);

    await runScheduledReminders(env, new Date("2027-01-11T09:05:00Z"));
    const row = await env.DB.prepare(`SELECT status, next_renewal_date FROM subscriptions`).first<any>();
    assert.deepEqual([row.status, row.next_renewal_date], ["active", "2027-02-10"]);
  });
});

describe("pause & soft-cancel lifecycle", () => {
  it("stamps pausedAt/canceledAt automatically and clears them on resume/reactivate", async () => {
    const { env, user } = await setup();
    const created = await addSub(env, user, {
      name: "Figma",
      nextRenewalDate: "2027-01-20",
      cancellationDate: "2027-01-15",
    });
    const id = created.subscription.id;

    // Pause with optional resumeDate
    const pauseRes = await handleUpdateSubscription(
      req({ status: "paused", pausedAt: "2026-12-30", resumeDate: "2027-02-01" }),
      env,
      user,
      id,
    );
    const paused = (await pauseRes.json()) as any;
    assert.equal(paused.subscription.status, "paused");
    assert.equal(paused.subscription.pausedAt, "2026-12-30");
    assert.equal(paused.subscription.resumeDate, "2027-02-01");
    assert.equal(paused.subscription.cancellationDate, null);

    // Resume via cron when resumeDate arrives
    await runScheduledReminders(env, new Date("2027-02-01T09:05:00Z"));
    const resumedRow = await env.DB.prepare(
      `SELECT status, paused_at, resume_date, next_renewal_date FROM subscriptions WHERE id = ?`,
    )
      .bind(id)
      .first<any>();
    assert.equal(resumedRow.status, "active");
    assert.equal(resumedRow.paused_at, null);
    assert.equal(resumedRow.resume_date, null);
    assert.equal(resumedRow.next_renewal_date, "2027-02-01");

    // Soft-cancel (keeps history via canceledAt, disables autoRenew)
    const cancelRes = await handleUpdateSubscription(
      req({ status: "canceled", canceledAt: "2027-02-02" }),
      env,
      user,
      id,
    );
    const canceled = (await cancelRes.json()) as any;
    assert.equal(canceled.subscription.status, "canceled");
    assert.equal(canceled.subscription.canceledAt, "2027-02-02");
    assert.equal(canceled.subscription.autoRenew, false);

    // Reactivate clears canceledAt
    const reactivateRes = await handleUpdateSubscription(req({ status: "active" }), env, user, id);
    const reactivated = (await reactivateRes.json()) as any;
    assert.equal(reactivated.subscription.status, "active");
    assert.equal(reactivated.subscription.canceledAt, null);
  });
});
