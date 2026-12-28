import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, it } from "node:test";
import { handleConfirmPage, handleUnsubscribePage } from "./memberEmails.ts";
import { handleCreateMember, handleDeleteMember, handleUpdateMember } from "./members.ts";
import { runScheduledReminders } from "./reminders.ts";
import {
  handleCreateSubscription,
  handleExportSubscriptions,
  handleImportSubscriptions,
  handleUpdateSubscription,
  listSubscriptions,
} from "./subscriptions.ts";
import type { Env, UserRow } from "./types.ts";

/** The slice of D1 the Worker uses, backed by an in-memory SQLite with the real migrations. */
function fakeD1(): D1Database {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const dir = new URL("../migrations/", import.meta.url);
  for (const file of readdirSync(dir).sort()) db.exec(readFileSync(new URL(file, dir), "utf8"));

  const statement = (sql: string, args: any[] = []) => ({
    bind: (...next: any[]) => statement(sql, next),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    first: async () => db.prepare(sql).get(...args) ?? null,
  });
  return {
    prepare: (sql: string) => statement(sql),
    batch: async (list: Array<ReturnType<typeof statement>>) => Promise.all(list.map((s) => s.run())),
  } as unknown as D1Database;
}

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

async function setup() {
  const env = { DB: fakeD1(), APP_ORIGIN: "https://flipdue.test", RESEND_API_KEY: "test-key" } as Env;
  const sent: Array<{ to: string[]; subject: string; text: string }> = [];
  globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    return new Response("{}", { status: 200 });
  }) as typeof fetch;

  for (const id of ["u1", "u2"]) {
    await env.DB.prepare(
      `INSERT INTO users (id, google_sub, email, name, ics_token, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'now', 'now')`,
    )
      .bind(id, `g-${id}`, `${id}@example.com`, `Owner ${id}`, `ics-${id}`)
      .run();
  }
  const user = await env.DB.prepare(`SELECT * FROM users WHERE id = 'u1'`).first<UserRow>();
  const other = await env.DB.prepare(`SELECT * FROM users WHERE id = 'u2'`).first<UserRow>();
  return { env, user: user!, other: other!, sent };
}

const req = (body: unknown, url = "https://flipdue.test/api", method = "POST") =>
  new Request(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });

async function addMember(env: Env, user: UserRow, body: object) {
  const res = await handleCreateMember(req(body), env, user);
  return { status: res.status, ...((await res.json()) as any) };
}

async function addSub(env: Env, user: UserRow, extra: object = {}) {
  const res = await handleCreateSubscription(
    req({ name: "Netflix", price: 20, currency: "USD", billingCycle: "monthly", nextRenewalDate: "2027-01-10", ...extra }),
    env,
    user,
  );
  return { status: res.status, ...((await res.json()) as any) };
}

const linkIn = (text: string, path: string) => new RegExp(`https://\\S*${path}\\?token=[A-Za-z0-9_-]+`).exec(text)![0];
const reminderTime = new Date("2027-01-08T09:05:00Z"); // two days before, at 09:00 UTC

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
    const repeat = await addMember(env, other, { name: "A", email: "a@example.com" });
    assert.match(repeat.emailError, /already sent/);
    for (const n of ["b", "c", "d", "e"]) await addMember(env, user, { name: n, email: `${n}@example.com` });
    const sixth = await addMember(env, user, { name: "f", email: "f@example.com" });
    assert.match(sixth.emailError, /limit/);
    assert.equal(sent.length, 5);
    const renamed = await handleUpdateMember(req({ name: "Ann" }), env, user, first.member.id);
    assert.equal(((await renamed.json()) as any).member.emailStatus, "pending");
    assert.equal(sent.length, 5);
  });

  it("rejects expired confirmation links", async () => {
    const { env, user, sent } = await setup();
    await addMember(env, user, { name: "Asha", email: "asha@example.com" });
    const later = new Date(Date.now() + 8 * 86_400_000);
    const res = await handleConfirmPage(new Request(linkIn(sent[0]!.text, "/api/members/confirm"), { method: "POST" }), env, later);
    assert.equal(res.status, 404);
  });
});
