import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { ReminderJob } from "./delivery.ts";
import { runScheduledReminders } from "./reminders.ts";
import { addMember, consume, fakeMessage, realFetch, req, setup } from "./testSupport.ts";
import type { Env, UserRow } from "./types.ts";
import {
  handleCreateVault,
  handleDeleteVault,
  handleListVault,
  handleRenewVault,
  handleUpdateVault,
} from "./vault.ts";

afterEach(() => {
  globalThis.fetch = realFetch;
});

const passport = { kind: "passport", title: "Passport", expiresOn: "2027-02-07" };

async function add(env: Env, user: UserRow, extra: object = {}) {
  const res = await handleCreateVault(req({ ...passport, ...extra }), env, user);
  return { status: res.status, ...((await res.json()) as any) };
}

const list = async (env: Env, user: UserRow) =>
  ((await (await handleListVault(req(undefined, undefined, "GET"), env, user)).json()) as any).items;

describe("vault API", () => {
  it("creates and lists, with defaults filled in", async () => {
    const { env, user, other } = await setup();
    const made = await add(env, user);
    assert.equal(made.status, 201);
    assert.equal(made.item.remindDaysBefore, 30);
    assert.equal(made.item.memberId, null);
    assert.equal((await list(env, user)).length, 1);
    assert.equal((await list(env, other)).length, 0);
  });

  it("rejects bad input", async () => {
    const { env, user } = await setup();
    assert.equal((await add(env, user, { title: " " })).status, 400);
    assert.equal((await add(env, user, { kind: "pet" })).status, 400);
    assert.equal((await add(env, user, { expiresOn: "2027-02-30" })).status, 400);
    assert.equal((await add(env, user, { repeatMonths: 601 })).status, 400);
  });

  it("changes only what is sent", async () => {
    const { env, user } = await setup();
    const { item } = await add(env, user, { notes: "Blue folder" });
    const res = await handleUpdateVault(req({ title: "Old passport" }), env, user, item.id);
    const changed = ((await res.json()) as any).item;
    assert.equal(changed.title, "Old passport");
    assert.equal(changed.notes, "Blue folder");
    assert.equal(changed.expiresOn, "2027-02-07");
  });

  it("keeps one account out of another's items and members", async () => {
    const { env, user, other } = await setup();
    const { item } = await add(env, user);
    assert.equal((await handleUpdateVault(req({ title: "x" }), env, other, item.id)).status, 404);
    assert.equal((await handleDeleteVault(req(undefined), env, other, item.id)).status, 404);
    assert.equal((await handleRenewVault(req({}), env, other, item.id)).status, 404);
    const theirs = await addMember(env, other, { name: "Sam" });
    assert.equal((await add(env, user, { memberId: theirs.member.id })).status, 400);
  });

  it("renews by the repeat, or asks for the new date", async () => {
    const { env, user } = await setup();
    const yearly = await add(env, user, { repeatMonths: 12 });
    const res = await handleRenewVault(req({}), env, user, yearly.item.id);
    assert.equal(((await res.json()) as any).item.expiresOn, "2028-02-07");

    const once = await add(env, user);
    assert.equal((await handleRenewVault(req({}), env, user, once.item.id)).status, 400);
    const dated = await handleRenewVault(req({ expiresOn: "2037-02-06" }), env, user, once.item.id);
    assert.equal(((await dated.json()) as any).item.expiresOn, "2037-02-06");
  });
});

/** 30 days before the passport above expires, at 09:00 UTC. */
const monthBefore = new Date("2027-01-08T09:05:00Z");

async function queued() {
  const t = await setup();
  const { env, user } = t;
  await env.DB.prepare(
    `INSERT INTO notification_channels (id, user_id, type, label, config_json, secret_enc, created_at, updated_at)
     VALUES ('c1', 'u1', 'email', 'Email', '{}', NULL, 'x', 'x')`,
  ).run();
  const jobs: ReminderJob[] = [];
  env.REMINDERS = {
    sendBatch: async (batch: Iterable<{ body: ReminderJob }>) => void jobs.push(...[...batch].map((m) => m.body)),
  } as unknown as Queue;
  const run = () => Promise.all(jobs.map((job) => consume(env, fakeMessage(job))));
  return { ...t, jobs, run };
}

describe("vault reminders", () => {
  it("sends one per channel on the chosen day, at 7 days and on the day, once each", async () => {
    const { env, user, jobs, sent, run } = await queued();
    await add(env, user);
    for (const date of ["2027-01-08", "2027-01-09", "2027-01-31", "2027-02-07"]) {
      await runScheduledReminders(env, new Date(`${date}T09:05:00Z`));
      await runScheduledReminders(env, new Date(`${date}T09:06:00Z`));
    }
    assert.equal(jobs.length, 3);
    await run();
    assert.equal(sent.length, 3);
    assert.match(sent[0]!.subject, /Passport/);
  });

  it("emails a confirmed member it belongs to", async () => {
    const { env, user, jobs, sent, run } = await queued();
    const { member } = await addMember(env, user, { name: "Asha", email: "asha@example.com" });
    await env.DB.prepare(`UPDATE members SET email_status = 'confirmed' WHERE id = ?`).bind(member.id).run();
    await add(env, user, { memberId: member.id });
    sent.length = 0;
    await runScheduledReminders(env, monthBefore);
    await runScheduledReminders(env, new Date("2027-01-08T09:06:00Z"));
    assert.equal(jobs.length, 2);
    await run();
    assert.equal(sent.filter((m) => m.to[0] === "asha@example.com").length, 1);
    assert.match(sent.find((m) => m.to[0] === "asha@example.com")!.text, /Unsubscribe: /);
  });

  it("does not email a member who hasn't confirmed", async () => {
    const { env, user, jobs } = await queued();
    const { member } = await addMember(env, user, { name: "Asha", email: "asha@example.com" });
    await add(env, user, { memberId: member.id });
    await runScheduledReminders(env, monthBefore);
    assert.deepEqual(jobs.map((j) => j.kind), ["vault"]);
  });

  it("sends nothing for an item that was deleted or moved while queued", async () => {
    const { env, user, sent, run } = await queued();
    const gone = await add(env, user);
    const moved = await add(env, user, { title: "Licence" });
    await runScheduledReminders(env, monthBefore);
    await handleDeleteVault(req(undefined), env, user, gone.item.id);
    await handleUpdateVault(req({ expiresOn: "2030-01-01" }), env, user, moved.item.id);
    await run();
    assert.equal(sent.length, 0);
  });
});
