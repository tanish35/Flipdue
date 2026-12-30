import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { handleClaimDue, handleListDues, handleMarkSharePaid, handlePayPage, handlePayQr, handleRespondInvite, handleUpdateDue, upiLink } from "./dues.ts";
import { runScheduledReminders } from "./reminders.ts";
import { handleUpdateSettings } from "./settings.ts";
import { addMember, addSub, realFetch, reminderTime, req, setup } from "./testSupport.ts";
import type { UserRow } from "./types.ts";

afterEach(() => {
  globalThis.fetch = realFetch;
});

/** u1 takes UPI and shares a 20 USD subscription with a member whose email is u2's account. */
async function household(accept = true) {
  const t = await setup();
  const { env, user, other, sent } = t;
  await handleUpdateSettings(req({ upiId: "owner@bank" }), env, user);
  const owner = (await env.DB.prepare(`SELECT * FROM users WHERE id = 'u1'`).first<UserRow>())!;
  const { member } = await addMember(env, owner, { name: "Asha", email: other.email });
  await addSub(env, owner, { shares: [{ memberId: null, percent: 50 }, { memberId: member.id, percent: 50 }] });
  const list = async (who: UserRow) => (await (await handleListDues(req(undefined), env, who)).json()) as any;
  if (accept) await handleRespondInvite(req({ accept: true }), env, other, member.id);
  sent.length = 0;
  return { env, owner, other, sent, member, list };
}

describe("member dues", () => {
  it("records each share once, in rupees", async () => {
    const { env, owner, list } = await household();
    await runScheduledReminders(env, reminderTime);
    await runScheduledReminders(env, reminderTime);
    const { owed } = await list(owner);
    assert.equal(owed.length, 1);
    assert.equal(owed[0].currency, "INR");
    assert.ok(owed[0].amount > 100);
    assert.equal(owed[0].status, "unpaid");
  });

  it("shows an invitee nothing but the inviter until they accept", async () => {
    const { env, other, member, list } = await household(false);
    await runScheduledReminders(env, reminderTime);
    const before = await list(other);
    assert.deepEqual(before.mine, []);
    assert.equal(before.invites.length, 1);
    assert.deepEqual(Object.keys(before.invites[0]).sort(), ["memberId", "ownerEmail", "ownerName"]);
    await handleRespondInvite(req({ accept: true }), env, other, member.id);
    assert.equal((await list(other)).mine.length, 1);
  });

  it("needs both sides: the member claims, the owner confirms", async () => {
    const { env, owner, other, sent, list } = await household();
    await runScheduledReminders(env, reminderTime);
    assert.match(sent[0]!.text, /Pay or mark as paid: https:\/\/flipdue\.test\/api\/pay\//);
    const due = (await list(other)).mine[0];

    assert.equal((await handleUpdateDue(req({ status: "paid" }), env, other, due.id)).status, 404);
    assert.equal((await handleClaimDue(req(undefined), env, owner, due.id)).status, 404);
    await handleClaimDue(req(undefined), env, other, due.id);
    assert.equal((await list(owner)).owed[0].status, "claimed");
    await handleUpdateDue(req({ status: "paid" }), env, owner, due.id);
    assert.equal((await list(other)).mine[0].status, "paid");
  });

  it("lets a member pay from the link without an account", async () => {
    const { env, owner, list } = await household();
    await runScheduledReminders(env, reminderTime);
    const { payToken } = (await list(owner)).owed[0];
    const url = `https://flipdue.test/api/pay/${payToken}`;

    const view = await (await handlePayPage(new Request(url), env, payToken)).text();
    assert.match(view, /upi:\/\/pay\?pa=owner@bank/);
    assert.equal((await list(owner)).owed[0].status, "unpaid", "opening the link changes nothing");

    const png = new Uint8Array(await (await handlePayQr(env, payToken)).arrayBuffer());
    assert.deepEqual([...png.slice(1, 4)], [80, 78, 71]);

    await handlePayPage(new Request(url, { method: "POST" }), env, payToken);
    assert.equal((await list(owner)).owed[0].status, "claimed");
    assert.equal((await handlePayPage(new Request(url), env, "nope")).status, 404);
  });

  it("emails as soon as a renewal is in its window, then only on the day", async () => {
    const { env, sent } = await household();
    const at = (date: string) => runScheduledReminders(env, new Date(`${date}T09:05:00Z`));
    await at("2027-01-09"); // added late: one day left of a two day window
    await at("2027-01-09");
    assert.equal(sent.length, 1);
    assert.match(sent[0]!.subject, /tomorrow/);
    await at("2027-01-10");
    await at("2027-01-10");
    assert.equal(sent.length, 2);
    assert.match(sent[1]!.subject, /today/);
  });

  it("sends from the exact custom minute", async () => {
    const { env, owner, sent } = await household();
    await handleUpdateSettings(req({ reminderHour: 9, reminderMinute: 7 }), env, owner);
    await runScheduledReminders(env, new Date("2027-01-08T09:06:00Z"));
    assert.equal(sent.length, 0);
    await runScheduledReminders(env, new Date("2027-01-08T09:07:00Z"));
    await runScheduledReminders(env, new Date("2027-01-08T09:08:00Z"));
    assert.equal(sent.length, 1);
  });

  it("lets the owner mark a share paid before any reminder", async () => {
    const { env, user, other } = await setup();
    const { member } = await addMember(env, user, { name: "Ravi", email: "ravi@example.com" });
    const sub = await addSub(env, user, { shares: [{ memberId: null, percent: 50 }, { memberId: member.id, percent: 50 }] });
    const body = { subscriptionId: sub.subscription.id, memberId: member.id };

    assert.equal((await handleMarkSharePaid(req(body), env, other)).status, 404);
    assert.equal((await handleMarkSharePaid(req(body), env, user)).status, 200);

    const due = await env.DB.prepare(`SELECT status, amount FROM member_dues`).all<{ status: string; amount: number }>();
    assert.deepEqual(due.results.map((d) => [d.status, d.amount]), [["paid", 10]]);
  });

  it("rejects a malformed UPI ID", async () => {
    const { env, user } = await setup();
    assert.equal((await handleUpdateSettings(req({ upiId: "x@y&am=1" }), env, user)).status, 400);
  });
});

describe("UPI link", () => {
  it("carries the subscription name and a short reference in the note", () => {
    const link = upiLink({ id: "abcdef12-3456", owner_upi: "me@upi", owner_name: "Me", amount: 199, currency: "INR", subscription_name: "Netflix" });
    assert.match(link!, /&tn=Netflix%20FDabcdef$/);
  });
});
