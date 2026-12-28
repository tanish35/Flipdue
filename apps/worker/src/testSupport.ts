// Shared helpers for the Worker tests. Not a test file itself.
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { consumeReminders, type ReminderJob } from "./delivery.ts";
import { handleCreateMember } from "./members.ts";
import { handleCreateSubscription } from "./subscriptions.ts";
import type { Env, UserRow } from "./types.ts";

/** The slice of D1 the Worker uses, backed by an in-memory SQLite with the real migrations. */
export function fakeD1(): D1Database {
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

export const realFetch = globalThis.fetch;
/** A queue message, recording what the consumer did with it. */
export function fakeMessage(body: ReminderJob, attempts = 1) {
  const message = {
    body,
    attempts,
    acked: false,
    retryDelay: null as number | null,
    ack: () => {
      message.acked = true;
    },
    retry: (options?: { delaySeconds?: number }) => {
      message.retryDelay = options?.delaySeconds ?? 0;
    },
  };
  return message;
}

export const consume = (env: Env, ...messages: Array<ReturnType<typeof fakeMessage>>) =>
  consumeReminders({ messages } as unknown as MessageBatch<ReminderJob>, env);

export async function setup() {
  const env = { DB: fakeD1(), APP_ORIGIN: "https://flipdue.test", RESEND_API_KEY: "test-key" } as Env;
  // Delivers straight away; tests that care about the queue replace this.
  env.REMINDERS = {
    sendBatch: async (batch: Iterable<{ body: ReminderJob }>) => consume(env, ...[...batch].map((m) => fakeMessage(m.body))),
  } as unknown as Queue;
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

export const req = (body: unknown, url = "https://flipdue.test/api", method = "POST") =>
  new Request(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });

export async function addMember(env: Env, user: UserRow, body: object) {
  const res = await handleCreateMember(req(body), env, user);
  return { status: res.status, ...((await res.json()) as any) };
}

export async function addSub(env: Env, user: UserRow, extra: object = {}) {
  const res = await handleCreateSubscription(
    req({ name: "Netflix", price: 20, currency: "USD", billingCycle: "monthly", nextRenewalDate: "2027-01-10", ...extra }),
    env,
    user,
  );
  return { status: res.status, ...((await res.json()) as any) };
}

export const linkIn = (text: string, path: string) => new RegExp(`https://\\S*${path}\\?token=[A-Za-z0-9_-]+`).exec(text)![0];
export const reminderTime = new Date("2027-01-08T09:05:00Z"); // two days before, at 09:00 UTC
