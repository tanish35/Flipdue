import { isValidDateString, parseDate, stepRenewalDate, type VaultInput, type VaultItem, type VaultKind } from "@cadence/shared";
import { apiError, json, readJsonBody } from "./http.ts";
import type { Env, UserRow, VaultRow } from "./types.ts";

const KINDS = new Set<VaultKind>(["passport", "license", "vehicle", "insurance", "warranty", "domain", "other"]);

export function mapVault(row: VaultRow): VaultItem {
  return {
    id: row.id,
    memberId: row.member_id,
    kind: row.kind as VaultKind,
    title: row.title,
    expiresOn: row.expires_on,
    repeatMonths: row.repeat_months,
    remindDaysBefore: row.remind_days_before,
    notes: row.notes,
  };
}

function sanitize(raw: Partial<VaultInput>): { data: VaultInput } | { error: string } {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title || title.length > 120) return { error: "Name must be 1 to 120 characters" };
  if (!KINDS.has(raw.kind as VaultKind)) return { error: "Choose what kind of item this is" };
  const expiresOn = typeof raw.expiresOn === "string" ? raw.expiresOn : "";
  if (!isValidDateString(expiresOn)) return { error: "Valid expiry date (YYYY-MM-DD) is required" };

  const repeatMonths = raw.repeatMonths ?? null;
  if (repeatMonths !== null && !(Number.isInteger(repeatMonths) && repeatMonths >= 1 && repeatMonths <= 600)) {
    return { error: "Repeat must be 1 to 600 months" };
  }
  const days = Math.round(Number(raw.remindDaysBefore ?? 30));
  const notes = typeof raw.notes === "string" ? raw.notes : "";
  if (notes.length > 2000) return { error: "Notes are too long" };

  return {
    data: {
      memberId: typeof raw.memberId === "string" && raw.memberId ? raw.memberId : null,
      kind: raw.kind as VaultKind,
      title,
      expiresOn,
      repeatMonths,
      remindDaysBefore: Number.isFinite(days) ? Math.max(0, Math.min(365, days)) : 30,
      notes,
    },
  };
}

const find = (env: Env, userId: string, id: string) =>
  env.DB.prepare(`SELECT * FROM vault_items WHERE id = ? AND user_id = ?`).bind(id, userId).first<VaultRow>();

async function ownsMember(env: Env, userId: string, memberId: string | null): Promise<boolean> {
  if (memberId === null) return true;
  return Boolean(
    await env.DB.prepare(`SELECT 1 AS hit FROM members WHERE id = ? AND user_id = ?`).bind(memberId, userId).first(),
  );
}

export async function listVaultRows(env: Env, userId: string): Promise<VaultRow[]> {
  const res = await env.DB.prepare(`SELECT * FROM vault_items WHERE user_id = ? ORDER BY expires_on, title`)
    .bind(userId)
    .all<VaultRow>();
  return res.results ?? [];
}

export async function handleListVault(request: Request, env: Env, user: UserRow): Promise<Response> {
  return json({ items: (await listVaultRows(env, user.id)).map(mapVault) }, {}, request, env);
}

/** Writes a new item, or replaces the one with this id. */
async function save(request: Request, env: Env, user: UserRow, raw: Partial<VaultInput>, id?: string): Promise<Response> {
  const result = sanitize(raw);
  if ("error" in result) return apiError(400, result.error, "validation", request, env);
  const d = result.data;
  if (!(await ownsMember(env, user.id, d.memberId))) {
    return apiError(400, "That person isn't in your household", "validation", request, env);
  }
  const now = new Date().toISOString();
  const values = [d.memberId, d.kind, d.title, d.expiresOn, d.repeatMonths, d.remindDaysBefore, d.notes, now];
  const itemId = id ?? crypto.randomUUID();
  await (id
    ? env.DB.prepare(
        `UPDATE vault_items SET member_id = ?, kind = ?, title = ?, expires_on = ?, repeat_months = ?,
         remind_days_before = ?, notes = ?, updated_at = ? WHERE id = ?`,
      ).bind(...values, id)
    : env.DB.prepare(
        `INSERT INTO vault_items (member_id, kind, title, expires_on, repeat_months, remind_days_before, notes, updated_at,
         id, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(...values, itemId, user.id, now)
  ).run();
  const row = (await find(env, user.id, itemId))!;
  return json({ item: mapVault(row) }, { status: id ? 200 : 201 }, request, env);
}

export async function handleCreateVault(request: Request, env: Env, user: UserRow): Promise<Response> {
  const body = await readJsonBody<Partial<VaultInput>>(request);
  return save(request, env, user, body ?? {});
}

const notFound = (request: Request, env: Env) => apiError(404, "Item not found", "not_found", request, env);

export async function handleUpdateVault(request: Request, env: Env, user: UserRow, id: string): Promise<Response> {
  const row = await find(env, user.id, id);
  if (!row) return notFound(request, env);
  const body = await readJsonBody<Partial<VaultInput>>(request);
  return save(request, env, user, { ...mapVault(row), ...(body ?? {}) }, id);
}

export async function handleDeleteVault(request: Request, env: Env, user: UserRow, id: string): Promise<Response> {
  const res = await env.DB.prepare(`DELETE FROM vault_items WHERE id = ? AND user_id = ?`).bind(id, user.id).run();
  if (!res.meta.changes) return notFound(request, env);
  return json({ ok: true }, {}, request, env);
}

/** Moves the expiry on: to the date given, otherwise by the item's repeat. */
export async function handleRenewVault(request: Request, env: Env, user: UserRow, id: string): Promise<Response> {
  const row = await find(env, user.id, id);
  if (!row) return notFound(request, env);
  const body = await readJsonBody<{ expiresOn?: unknown }>(request);
  const given = typeof body?.expiresOn === "string" ? body.expiresOn : null;
  if (!given && !row.repeat_months) {
    return apiError(400, "Enter the new expiry date", "validation", request, env);
  }
  const expiresOn =
    given ?? stepRenewalDate(row.expires_on, "monthly", row.repeat_months!, null, parseDate(row.expires_on).day);
  return save(request, env, user, { ...mapVault(row), expiresOn }, id);
}
