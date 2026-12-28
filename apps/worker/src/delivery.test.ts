import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { ReminderJob } from "./delivery.ts";
import { runScheduledReminders } from "./reminders.ts";
import { addSub, consume, fakeMessage, realFetch, reminderTime, setup } from "./testSupport.ts";

afterEach(() => {
  globalThis.fetch = realFetch;
});

/** One webhook channel, one subscription due, and a queue that only collects. */
async function queued() {
  const t = await setup();
  const { env, user } = t;
  await env.DB.prepare(
    `INSERT INTO notification_channels (id, user_id, type, label, config_json, secret_enc, created_at, updated_at)
     VALUES ('c1', 'u1', 'email', 'Email', '{}', NULL, 'x', 'x')`,
  ).run();
  await addSub(env, user);
  const jobs: ReminderJob[] = [];
  env.REMINDERS = {
    sendBatch: async (batch: Iterable<{ body: ReminderJob }>) => void jobs.push(...[...batch].map((m) => m.body)),
  } as unknown as Queue;
  const status = () => env.DB.prepare(`SELECT status FROM notification_logs`).first<{ status: string }>();
  return { ...t, jobs, status };
}

describe("reminder queue", () => {
  it("queues each reminder once and sends nothing from the cron", async () => {
    const { env, jobs, sent, status } = await queued();
    await runScheduledReminders(env, reminderTime);
    await runScheduledReminders(env, new Date("2027-01-08T09:06:00Z"));
    assert.equal(jobs.length, 1);
    assert.equal(sent.length, 0);
    assert.equal((await status())!.status, "queued");
  });

  it("sends once even if the message is delivered twice", async () => {
    const { env, jobs, sent, status } = await queued();
    await runScheduledReminders(env, reminderTime);
    const first = fakeMessage(jobs[0]!);
    await consume(env, first);
    await consume(env, fakeMessage(jobs[0]!));
    assert.equal(first.acked, true);
    assert.equal(sent.length, 1);
    assert.equal((await status())!.status, "sent");
  });

  it("retries a failed send, waiting longer each time", async () => {
    const { env, jobs, status } = await queued();
    await runScheduledReminders(env, reminderTime);
    globalThis.fetch = (async () => new Response("", { status: 429 })) as typeof fetch;
    const failed = fakeMessage(jobs[0]!, 2);
    await consume(env, failed);
    assert.equal(failed.acked, false);
    assert.equal(failed.retryDelay, 300);
    assert.equal((await status())!.status, "failed");

    globalThis.fetch = (async () => new Response("{}")) as typeof fetch;
    await consume(env, fakeMessage(jobs[0]!, 3));
    assert.equal((await status())!.status, "sent");
  });

  it("skips a reminder that stopped applying while it waited", async () => {
    const { env, jobs, sent, status } = await queued();
    await runScheduledReminders(env, reminderTime);
    await env.DB.prepare(`UPDATE subscriptions SET status = 'paused'`).run();
    await consume(env, fakeMessage(jobs[0]!));
    assert.equal(sent.length, 0);
    assert.equal((await status())!.status, "skipped");
  });

  it("releases its claim when the queue is unavailable", async () => {
    const { env, status } = await queued();
    env.REMINDERS = { sendBatch: async () => { throw new Error("down"); } } as unknown as Queue;
    await assert.rejects(runScheduledReminders(env, reminderTime));
    assert.equal(await status(), null);
  });
});
