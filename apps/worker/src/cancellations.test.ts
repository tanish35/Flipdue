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
