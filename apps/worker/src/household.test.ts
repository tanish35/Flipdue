import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { handleConfirmPage, handleUnsubscribePage } from "./memberEmails.ts";
import { handleDeleteMember, handleUpdateMember } from "./members.ts";
import { runScheduledReminders } from "./reminders.ts";
import {
  handleExportSubscriptions,
  handleImportSubscriptions,
  handleUpdateSubscription,
  listSubscriptions,
} from "./subscriptions.ts";
import { addMember, addSub, linkIn, realFetch, reminderTime, req, setup } from "./testSupport.ts";

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("household members", () => {
  it("keeps members private to their owner", async () => {
    const { env, user, other } = await setup();
    const { member } = await addMember(env, user, { name: "Asha" });
    assert.equal((await addSub(env, other, { shares: [{ memberId: member.id, percent: 100 }] })).status, 400);
    assert.equal((await addMember(env, user, { name: "asha" })).status, 400);
    assert.equal((await addMember(env, user, { name: "You" })).status, 400);
  });

  it("saves a split, keeps it on unrelated edits and returns it to you on removal", async () => {
    const { env, user } = await setup();
    const { member } = await addMember(env, user, { name: "Asha" });
    const split = [
      { memberId: null, percent: 40 },
      { memberId: member.id, percent: 60 },
    ];
    const { subscription } = await addSub(env, user, { shares: split });
    assert.deepEqual(subscription.shares, split);

    const patched = await handleUpdateSubscription(req({ price: 30 }), env, user, subscription.id);
    assert.deepEqual(((await patched.json()) as any).subscription.shares, split);

    await handleDeleteMember(req(undefined), env, user, member.id);
    assert.deepEqual((await listSubscriptions(env, user.id))[0]!.shares, []);
  });

  it("round-trips members and splits through a backup", async () => {
    const { env, user, other, sent } = await setup();
    const { member } = await addMember(env, user, { name: "Asha", email: "asha@example.com" });
    await addSub(env, user, { shares: [{ memberId: member.id, percent: 100 }] });
    const bundle = await (await handleExportSubscriptions(req(undefined, "https://x.test/e", "GET"), env, user)).json();
    sent.length = 0;

    await handleImportSubscriptions(req(bundle), env, other);
    const [imported] = await listSubscriptions(env, other.id);
    assert.equal(imported!.shares.length, 1);
    assert.notEqual(imported!.shares[0]!.memberId, member.id);
    assert.equal(sent.length, 0);

    const csv = await (await handleExportSubscriptions(req(undefined, "https://x.test/e?format=csv", "GET"), env, user)).text();
    assert.match(csv, /whoPays/);
    assert.match(csv, /Asha:100/);
  });

  it("emails a member only after they confirm, once, until they unsubscribe", async () => {
    const { env, user, sent } = await setup();
    const { member } = await addMember(env, user, { name: "Asha", email: "Asha@example.com" });
    assert.equal(member.emailStatus, "pending");
    assert.equal(sent.length, 1);
    await addSub(env, user, { shares: [{ memberId: null, percent: 50 }, { memberId: member.id, percent: 50 }] });

    await runScheduledReminders(env, reminderTime);
    assert.equal(sent.length, 1, "nothing while pending");

    const confirm = linkIn(sent[0]!.text, "/api/members/confirm");
    await handleConfirmPage(new Request(confirm), env); // a mail scanner opening the link
    const row = () => env.DB.prepare(`SELECT email_status FROM members WHERE id = ?`).bind(member.id).first<any>();
    assert.equal((await row()).email_status, "pending");
    await handleConfirmPage(new Request(confirm, { method: "POST" }), env);
    assert.equal((await row()).email_status, "confirmed");

    await runScheduledReminders(env, reminderTime);
    await runScheduledReminders(env, reminderTime);
    assert.equal(sent.length, 2);
    assert.match(sent[1]!.text, /Your share is \$10\.00 \(50%\)/);

    await handleUnsubscribePage(new Request(linkIn(sent[1]!.text, "/api/members/unsubscribe"), { method: "POST" }), env);
    assert.equal((await row()).email_status, "unsubscribed");
    const again = await addMember(env, user, { name: "Sneaky", email: "asha@example.com" });
    assert.match(again.emailError, /unsubscribed/);
    assert.equal(sent.length, 2);
  });

  it("rate limits confirmations", async () => {
    const { env, user, other, sent } = await setup();
    const first = await addMember(env, user, { name: "A", email: "a@example.com" });
    // Removing and re-adding reaches them again, up to three emails to one address a day.
    await handleDeleteMember(req(undefined), env, user, first.member.id);
    const again = await addMember(env, user, { name: "A", email: "a@example.com" });
    assert.equal(again.emailError, null);
    assert.equal((await addMember(env, other, { name: "A", email: "a@example.com" })).emailError, null);
    const fourth = await addMember(env, other, { name: "A2", email: "a@example.com" });
    assert.match(fourth.emailError, /too many/);
    for (const n of ["b", "c", "d"]) await addMember(env, user, { name: n, email: `${n}@example.com` });
    const sixth = await addMember(env, user, { name: "f", email: "f@example.com" });
    assert.match(sixth.emailError, /limit/);
    assert.equal(sent.length, 6);
    const renamed = await handleUpdateMember(req({ name: "Ann" }), env, user, again.member.id);
    assert.equal(((await renamed.json()) as any).member.emailStatus, "pending");
    assert.equal(sent.length, 6);
  });

  it("rejects expired confirmation links", async () => {
    const { env, user, sent } = await setup();
    await addMember(env, user, { name: "Asha", email: "asha@example.com" });
    const later = new Date(Date.now() + 8 * 86_400_000);
    const res = await handleConfirmPage(new Request(linkIn(sent[0]!.text, "/api/members/confirm"), { method: "POST" }), env, later);
    assert.equal(res.status, 404);
  });
});
