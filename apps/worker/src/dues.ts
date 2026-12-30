import {
  convertCurrency,
  formatMoney,
  percentFor,
  type Due,
  type Invite,
  type Subscription,
  type SubscriptionShare,
} from "@cadence/shared";
import { decryptSecretJson, randomToken } from "./crypto.ts";
import { apiError, json, readJsonBody } from "./http.ts";
import { loadShares } from "./members.ts";
import { page } from "./page.ts";
import { qrPng } from "./qr.ts";
import { getExchangeRates } from "./rates.ts";
import { sendChannelMessage } from "./settings.ts";
import { mapSubscription } from "./subscriptions.ts";
import type { Env, NotificationChannelRow, SubscriptionRow, UserRow } from "./types.ts";

type DueStatus = Due["status"];

interface DueRow {
  id: string;
  member_id: string;
  subscription_id: string;
  renewal_date: string;
  amount: number;
  currency: string;
  status: DueStatus;
  pay_token: string;
  member_name: string;
  member_email: string | null;
  member_status: string;
  subscription_name: string;
  owner_id: string;
  owner_name: string;
  owner_upi: string | null;
}

const SELECT_DUES = `SELECT d.*, m.name AS member_name, m.email AS member_email, m.email_status AS member_status,
  s.name AS subscription_name, u.id AS owner_id, u.name AS owner_name, u.upi_id AS owner_upi
  FROM member_dues d
  JOIN members m ON m.id = d.member_id
  JOIN subscriptions s ON s.id = d.subscription_id
  JOIN users u ON u.id = m.user_id`;

/** upi:// deep link that payment apps and QR scanners understand. UPI only takes rupees. */
export function upiLink(due: { id: string; owner_upi: string | null; owner_name: string; amount: number; currency: string; subscription_name: string }): string | null {
  if (!due.owner_upi || due.currency !== "INR") return null;
  return `upi://pay?pa=${due.owner_upi}&pn=${encodeURIComponent(due.owner_name)}&am=${due.amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`${due.subscription_name} FD${due.id.slice(0, 6)}`)}`;
}

function mapDue(row: DueRow): Due {
  return {
    id: row.id,
    memberId: row.member_id,
    memberName: row.member_name,
    ownerName: row.owner_name,
    subscriptionId: row.subscription_id,
    subscriptionName: row.subscription_name,
    renewalDate: row.renewal_date,
    amount: row.amount,
    currency: row.currency,
    status: row.status,
    payToken: row.pay_token,
    canPayByUpi: upiLink(row) !== null,
  };
}

/**
 * Records what each member owes for renewals that are coming up. The amount is fixed
 * when first recorded, in rupees when the owner takes UPI.
 */
export async function recordDues(
  env: Env,
  user: UserRow,
  upcoming: Array<{ sub: Subscription; shares: SubscriptionShare[] }>,
  now: Date,
  onlyMemberId?: string,
): Promise<void> {
  const rates = user.upi_id ? await getExchangeRates(env) : null;
  for (const { sub, shares } of upcoming) {
    for (const share of shares) {
      if (share.memberId === null || (onlyMemberId && share.memberId !== onlyMemberId)) continue;
      const own = (sub.price * percentFor(shares, share.memberId)) / 100;
      const currency = user.upi_id ? "INR" : sub.currency;
      const amount = Math.round(convertCurrency(own, sub.currency, currency, rates) * 100) / 100;
      await env.DB.prepare(
        `INSERT OR IGNORE INTO member_dues (id, member_id, subscription_id, renewal_date, amount, currency, pay_token, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(crypto.randomUUID(), share.memberId, sub.id, sub.nextRenewalDate, amount, currency, randomToken(24), now.toISOString(), now.toISOString())
        .run();
    }
  }
}

export async function findDueFor(env: Env, memberId: string, subscriptionId: string, renewalDate: string): Promise<DueRow | null> {
  return env.DB.prepare(`${SELECT_DUES} WHERE d.member_id = ? AND d.subscription_id = ? AND d.renewal_date = ?`)
    .bind(memberId, subscriptionId, renewalDate)
    .first<DueRow>();
}

const dueByToken = (env: Env, token: string) =>
  env.DB.prepare(`${SELECT_DUES} WHERE d.pay_token = ?`).bind(token).first<DueRow>();

async function setStatus(env: Env, id: string, status: DueStatus, from: DueStatus[]): Promise<boolean> {
  const res = await env.DB.prepare(
    `UPDATE member_dues SET status = ?, updated_at = ? WHERE id = ? AND status IN (${from.map(() => "?").join(",")})`,
  )
    .bind(status, new Date().toISOString(), id, ...from)
    .run();
  return Boolean(res.meta.changes);
}

/** Moves a due to "says paid" and tells the owner, once. */
async function claim(env: Env, due: DueRow): Promise<void> {
  if (!(await setStatus(env, due.id, "claimed", ["unpaid"]))) return;
  const owner = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(due.owner_id).first<UserRow>();
  const channels = await env.DB.prepare(`SELECT * FROM notification_channels WHERE user_id = ? AND enabled = 1`)
    .bind(due.owner_id)
    .all<NotificationChannelRow>();
  const subject = `${due.member_name} says they've paid`;
  const message = `${due.member_name} says they've paid ${formatMoney(due.amount, due.currency)} for ${due.subscription_name}. Confirm it in Flipdue under Household.`;
  for (const channel of channels.results ?? []) {
    try {
      const secrets = await decryptSecretJson(channel.secret_enc, env.ENCRYPTION_KEY);
      await sendChannelMessage(env, owner!.email, channel, secrets, subject, message);
    } catch (err) {
      // The claim still shows in the app; a broken channel shouldn't fail the member's tap.
      console.error("Claim notice failed:", err instanceof Error ? err.message : err);
    }
  }
}

/** Public payment page for one due, reached from the reminder email. No account needed. */
export async function handlePayPage(request: Request, env: Env, token: string): Promise<Response> {
  let due = await dueByToken(env, token);
  if (!due) return page("Link not found", "This payment link is no longer valid.", undefined, 404);
  if (request.method === "POST") {
    await claim(env, due);
    due = (await dueByToken(env, token))!;
  }

  const amount = formatMoney(due.amount, due.currency);
  const what = `your share of ${due.subscription_name}, renewing ${due.renewal_date}`;
  if (due.status === "paid") return page("All settled", `${due.owner_name} has confirmed ${amount}, ${what}.`);
  if (due.status === "claimed") {
    return page("Waiting for confirmation", `We've told ${due.owner_name} you paid ${amount}, ${what}.`);
  }

  const upi = upiLink(due);
  const extra = upi
    ? { image: `/api/pay/${token}/qr.png`, caption: `UPI ID: ${due.owner_upi}`, link: { label: "Open UPI app", url: upi } }
    : undefined;
  return page(`Pay ${amount}`, `To ${due.owner_name} for ${what}.`, "I've paid", 200, extra);
}

export async function handlePayQr(env: Env, token: string): Promise<Response> {
  const due = await dueByToken(env, token);
  const upi = due ? upiLink(due) : null;
  if (!upi) return new Response("Not found", { status: 404 });
  return new Response((await qrPng(upi)) as Uint8Array<ArrayBuffer>, { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=300" } });
}

/** Members that point at this account's Google email, in other people's households. */
const LINKED = `lower(m.email) = lower(?) AND m.user_id != ?`;

export async function handleListDues(request: Request, env: Env, user: UserRow): Promise<Response> {
  const owed = await env.DB.prepare(`${SELECT_DUES} WHERE u.id = ? ORDER BY d.renewal_date DESC`).bind(user.id).all<DueRow>();
  const mine = await env.DB.prepare(
    `${SELECT_DUES} WHERE ${LINKED} AND m.email_status = 'confirmed' ORDER BY d.renewal_date DESC`,
  )
    .bind(user.email, user.id)
    .all<DueRow>();
  // Until they accept, an invitation says who added them and nothing else.
  const invites = await env.DB.prepare(
    `SELECT m.id AS memberId, u.name AS ownerName, u.email AS ownerEmail FROM members m
     JOIN users u ON u.id = m.user_id WHERE ${LINKED} AND m.email_status = 'pending'`,
  )
    .bind(user.email, user.id)
    .all<Invite>();

  return json(
    {
      owed: (owed.results ?? []).map(mapDue),
      mine: (mine.results ?? []).map(mapDue),
      invites: invites.results ?? [],
    },
    {},
    request,
    env,
  );
}

/** The owner confirms a payment, sends it back, or records cash. */
export async function handleUpdateDue(request: Request, env: Env, user: UserRow, dueId: string): Promise<Response> {
  const body = await readJsonBody<{ status?: unknown }>(request);
  if (body?.status !== "paid" && body?.status !== "unpaid") {
    return apiError(400, "Status must be paid or unpaid", "validation", request, env);
  }
  const due = await env.DB.prepare(`${SELECT_DUES} WHERE d.id = ? AND u.id = ?`).bind(dueId, user.id).first<DueRow>();
  if (!due) return apiError(404, "Payment not found", "not_found", request, env);
  await setStatus(env, dueId, body.status, ["unpaid", "claimed", "paid"]);
  return json({ ok: true }, {}, request, env);
}

/** The owner records a share as paid, even before any reminder has asked for it. */
export async function handleMarkSharePaid(request: Request, env: Env, user: UserRow): Promise<Response> {
  const body = await readJsonBody<{ subscriptionId?: unknown; memberId?: unknown }>(request);
  const { subscriptionId, memberId } = body ?? {};
  if (typeof subscriptionId !== "string" || typeof memberId !== "string") {
    return apiError(400, "Expected subscriptionId and memberId", "validation", request, env);
  }
  const row = await env.DB.prepare(`SELECT * FROM subscriptions WHERE id = ? AND user_id = ?`)
    .bind(subscriptionId, user.id)
    .first<SubscriptionRow>();
  const shares = row ? ((await loadShares(env, user.id)).get(row.id) ?? []) : [];
  if (!row || !percentFor(shares, memberId)) return apiError(404, "Share not found", "not_found", request, env);

  const sub = mapSubscription(row);
  await recordDues(env, user, [{ sub, shares }], new Date(), memberId);
  const due = (await findDueFor(env, memberId, sub.id, sub.nextRenewalDate))!;
  await setStatus(env, due.id, "paid", ["unpaid", "claimed"]);
  return json({ ok: true }, {}, request, env);
}

/** A signed-in member marks their own due as paid. */
export async function handleClaimDue(request: Request, env: Env, user: UserRow, dueId: string): Promise<Response> {
  const due = await env.DB.prepare(`${SELECT_DUES} WHERE d.id = ? AND ${LINKED} AND m.email_status = 'confirmed'`)
    .bind(dueId, user.email, user.id)
    .first<DueRow>();
  if (!due) return apiError(404, "Payment not found", "not_found", request, env);
  await claim(env, due);
  return json({ ok: true }, {}, request, env);
}

export async function handleRespondInvite(request: Request, env: Env, user: UserRow, memberId: string): Promise<Response> {
  const body = await readJsonBody<{ accept?: unknown }>(request);
  if (typeof body?.accept !== "boolean") return apiError(400, "Expected accept", "validation", request, env);
  const res = await env.DB.prepare(
    `UPDATE members AS m SET email_status = ?, confirm_token_hash = NULL, confirm_expires_at = NULL
     WHERE m.id = ? AND ${LINKED} AND m.email_status = 'pending'`,
  )
    .bind(body.accept ? "confirmed" : "unsubscribed", memberId, user.email, user.id)
    .run();
  if (!res.meta.changes) return apiError(404, "Invitation not found", "not_found", request, env);
  return json({ ok: true }, {}, request, env);
}
