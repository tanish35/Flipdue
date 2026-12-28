import { MAX_MEMBERS, removeMemberFromShares, type Member, type MemberEmailStatus, type SubscriptionShare } from "@cadence/shared";
import { randomToken, sha256Base64Url } from "./crypto.ts";
import { apiError, json, readJsonBody } from "./http.ts";
import { sendConfirmation } from "./memberEmails.ts";
import type { Env, MemberRow, UserRow } from "./types.ts";

const COLORS = ["#2563EB", "#DB2777", "#D97706", "#059669", "#7C3AED", "#DC2626", "#0891B2", "#65A30D", "#C026D3", "#475569"];
const EMAIL_PATTERN = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

export function mapMember(row: MemberRow): Member {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    email: row.email,
    emailStatus: row.email_status as MemberEmailStatus,
  };
}

export const emailHash = (email: string) => sha256Base64Url(email.trim().toLowerCase());

export async function listMemberRows(env: Env, userId: string): Promise<MemberRow[]> {
  const res = await env.DB.prepare(`SELECT * FROM members WHERE user_id = ? ORDER BY created_at, name`)
    .bind(userId)
    .all<MemberRow>();
  return res.results ?? [];
}

/** Every split the user has, keyed by subscription id. */
export async function loadShares(env: Env, userId: string): Promise<Map<string, SubscriptionShare[]>> {
  const res = await env.DB.prepare(
    `SELECT sh.subscription_id, sh.member_id, sh.percent FROM subscription_shares sh
     JOIN subscriptions s ON s.id = sh.subscription_id
     WHERE s.user_id = ? ORDER BY sh.rowid`,
  )
    .bind(userId)
    .all<{ subscription_id: string; member_id: string | null; percent: number }>();

  const map = new Map<string, SubscriptionShare[]>();
  for (const row of res.results ?? []) {
    const list = map.get(row.subscription_id) ?? [];
    list.push({ memberId: row.member_id, percent: row.percent });
    map.set(row.subscription_id, list);
  }
  return map;
}

export function shareStatements(env: Env, subscriptionId: string, shares: SubscriptionShare[]) {
  return [
    env.DB.prepare(`DELETE FROM subscription_shares WHERE subscription_id = ?`).bind(subscriptionId),
    ...shares.map((s) =>
      env.DB.prepare(`INSERT INTO subscription_shares (subscription_id, member_id, percent) VALUES (?, ?, ?)`).bind(
        subscriptionId,
        s.memberId,
        s.percent,
      ),
    ),
  ];
}

export function cleanMemberName(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().slice(0, 40) : "";
}

/** "You" is how backups name the account owner, so members can't take it. */
export function memberNameError(name: string, others: MemberRow[]): string | null {
  if (!name) return "Name is required";
  if (name.toLowerCase() === "you") return "\"You\" is already you";
  if (others.some((m) => m.name.toLowerCase() === name.toLowerCase())) return "You already have a member with that name";
  return null;
}

/** null clears the address, undefined means it wasn't valid. */
export function cleanEmail(raw: unknown): string | null | undefined {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "string") return undefined;
  const email = raw.trim().toLowerCase();
  if (!email) return null;
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : undefined;
}

export async function insertMember(
  env: Env,
  userId: string,
  input: { name: string; color?: unknown; email: string | null },
  existingCount: number,
): Promise<MemberRow> {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const color =
    typeof input.color === "string" && /^#[0-9a-fA-F]{6}$/.test(input.color)
      ? input.color
      : COLORS[existingCount % COLORS.length]!;
  await env.DB.prepare(
    `INSERT INTO members (id, user_id, name, color, email, email_status, unsubscribe_token, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, userId, input.name, color, input.email, input.email ? "pending" : "none", randomToken(24), now, now)
    .run();
  return (await env.DB.prepare(`SELECT * FROM members WHERE id = ?`).bind(id).first<MemberRow>())!;
}

/** Sends the confirmation (when there's a pending address) and returns the member as it now stands. */
async function respondWithConfirmation(
  request: Request,
  env: Env,
  user: UserRow,
  row: MemberRow,
  send: boolean,
  status = 200,
): Promise<Response> {
  const emailError = send && row.email_status === "pending" ? await sendConfirmation(env, user, row) : null;
  const fresh = await env.DB.prepare(`SELECT * FROM members WHERE id = ?`).bind(row.id).first<MemberRow>();
  return json({ member: mapMember(fresh!), emailError }, { status }, request, env);
}

export async function handleListMembers(request: Request, env: Env, user: UserRow): Promise<Response> {
  const rows = await listMemberRows(env, user.id);
  return json({ members: rows.map(mapMember), emailAvailable: Boolean(env.RESEND_API_KEY?.trim()) }, {}, request, env);
}

export async function handleCreateMember(request: Request, env: Env, user: UserRow): Promise<Response> {
  const body = await readJsonBody<{ name?: unknown; color?: unknown; email?: unknown }>(request);
  if (!body) return apiError(400, "Invalid JSON body", "bad_request", request, env);

  const rows = await listMemberRows(env, user.id);
  if (rows.length >= MAX_MEMBERS) return apiError(400, `You can add up to ${MAX_MEMBERS} members`, "validation", request, env);
  const name = cleanMemberName(body.name);
  const nameError = memberNameError(name, rows);
  if (nameError) return apiError(400, nameError, "validation", request, env);
  const email = cleanEmail(body.email);
  if (email === undefined) return apiError(400, "That email address doesn't look right", "validation", request, env);

  const row = await insertMember(env, user.id, { name, color: body.color, email }, rows.length);
  return respondWithConfirmation(request, env, user, row, true, 201);
}

export async function handleUpdateMember(request: Request, env: Env, user: UserRow, memberId: string): Promise<Response> {
  const rows = await listMemberRows(env, user.id);
  const row = rows.find((m) => m.id === memberId);
  if (!row) return apiError(404, "Member not found", "not_found", request, env);
  const body = await readJsonBody<{ name?: unknown; email?: unknown }>(request);
  if (!body) return apiError(400, "Invalid JSON body", "bad_request", request, env);

  const name = body.name === undefined ? row.name : cleanMemberName(body.name);
  const nameError = memberNameError(name, rows.filter((m) => m.id !== memberId));
  if (nameError) return apiError(400, nameError, "validation", request, env);
  const email = body.email === undefined ? row.email : cleanEmail(body.email);
  if (email === undefined) return apiError(400, "That email address doesn't look right", "validation", request, env);

  const now = new Date().toISOString();
  const emailChanged = email !== row.email;
  if (emailChanged) {
    await env.DB.prepare(
      `UPDATE members SET name = ?, email = ?, email_status = ?, confirm_token_hash = NULL,
       confirm_expires_at = NULL, unsubscribe_token = ?, updated_at = ? WHERE id = ?`,
    )
      .bind(name, email, email ? "pending" : "none", randomToken(24), now, memberId)
      .run();
  } else {
    await env.DB.prepare(`UPDATE members SET name = ?, updated_at = ? WHERE id = ?`).bind(name, now, memberId).run();
  }
  const fresh = await env.DB.prepare(`SELECT * FROM members WHERE id = ?`).bind(memberId).first<MemberRow>();
  return respondWithConfirmation(request, env, user, fresh!, emailChanged);
}

export async function handleResendConfirmation(request: Request, env: Env, user: UserRow, memberId: string): Promise<Response> {
  const row = (await listMemberRows(env, user.id)).find((m) => m.id === memberId);
  if (!row) return apiError(404, "Member not found", "not_found", request, env);
  return respondWithConfirmation(request, env, user, row, true);
}

/** Removing a member hands their share of each subscription back to you. */
export async function handleDeleteMember(request: Request, env: Env, user: UserRow, memberId: string): Promise<Response> {
  const row = (await listMemberRows(env, user.id)).find((m) => m.id === memberId);
  if (!row) return apiError(404, "Member not found", "not_found", request, env);

  const statements = [];
  for (const [subscriptionId, shares] of await loadShares(env, user.id)) {
    if (shares.some((s) => s.memberId === memberId)) {
      statements.push(...shareStatements(env, subscriptionId, removeMemberFromShares(shares, memberId)));
    }
  }
  statements.push(env.DB.prepare(`DELETE FROM members WHERE id = ?`).bind(memberId));
  await env.DB.batch(statements);
  return json({ ok: true }, {}, request, env);
}
