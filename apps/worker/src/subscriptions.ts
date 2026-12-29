import {
  isValidDateString,
  parseDate,
  stepRenewalDate,
  todayInTimezone,
  type BillingCycle,
  MAX_MEMBERS,
  normalizeShares,
  type ExportBundle,
  type Subscription,
  type SubscriptionInput,
  type SubscriptionShare,
  type SubscriptionStatus,
} from "@cadence/shared";
import { apiError, json, readJsonBody } from "./http.ts";
import {
  cleanEmail,
  cleanMemberName,
  insertMember,
  listMemberRows,
  loadShares,
  memberNameError,
  shareStatements,
} from "./members.ts";
import type { Env, SubscriptionRow, UserRow } from "./types.ts";

const VALID_CYCLES = new Set<BillingCycle>([
  "weekly",
  "biweekly",
  "monthly",
  "quarterly",
  "semiannual",
  "yearly",
  "custom",
]);
const VALID_STATUSES = new Set<SubscriptionStatus>(["active", "trial", "paused", "canceled"]);

export function mapSubscription(row: SubscriptionRow): Subscription {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags_json);
    if (Array.isArray(parsed)) tags = parsed.filter((t): t is string => typeof t === "string");
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    iconKey: row.icon_key,
    iconBg: row.icon_bg,
    iconUrl: row.icon_url,
    price: row.price,
    currency: row.currency,
    billingCycle: (VALID_CYCLES.has(row.billing_cycle as BillingCycle)
      ? row.billing_cycle
      : "monthly") as BillingCycle,
    intervalDays: row.interval_days,
    nextRenewalDate: row.next_renewal_date,
    anchorDay: row.anchor_day,
    status: (VALID_STATUSES.has(row.status as SubscriptionStatus) ? row.status : "active") as SubscriptionStatus,
    category: row.category,
    paymentMethod: row.payment_method,
    reminderDaysBefore: row.reminder_days_before,
    cancellationDate: row.cancellation_date ?? null,
    cancellationDaysBefore: row.cancellation_days_before ?? 0,
    autoRenew: row.auto_renew === 1,
    notes: row.notes,
    tags,
    url: row.url,
    lastPaidDate: row.last_paid_date,
    pausedAt: row.paused_at ?? null,
    resumeDate: row.resume_date ?? null,
    canceledAt: row.canceled_at ?? null,
    shares: [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sanitizeInput(raw: Partial<SubscriptionInput>): { data?: Required<Pick<SubscriptionInput, "name" | "price" | "currency" | "billingCycle" | "nextRenewalDate">> & SubscriptionInput; error?: string } {
  const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 120) : "";
  if (!name) return { error: "Name is required" };

  const price = Number(raw.price);
  if (!Number.isFinite(price) || price < 0 || price > 10_000_000) return { error: "Valid price is required" };

  const currency = typeof raw.currency === "string" && /^[A-Za-z]{3}$/.test(raw.currency.trim())
    ? raw.currency.trim().toUpperCase()
    : "USD";

  const billingCycle = (typeof raw.billingCycle === "string" && VALID_CYCLES.has(raw.billingCycle as BillingCycle)
    ? raw.billingCycle
    : "monthly") as BillingCycle;

  const intervalDays = billingCycle === "custom" ? Math.max(1, Math.min(3650, Math.round(Number(raw.intervalDays ?? 30)))) : null;

  const nextRenewalDate = typeof raw.nextRenewalDate === "string" ? raw.nextRenewalDate.trim() : "";
  if (!isValidDateString(nextRenewalDate)) return { error: "Valid next renewal date (YYYY-MM-DD) is required" };

  const status = (typeof raw.status === "string" && VALID_STATUSES.has(raw.status as SubscriptionStatus)
    ? raw.status
    : "active") as SubscriptionStatus;

  const reminderDaysBefore = Math.max(0, Math.min(60, Math.round(Number(raw.reminderDaysBefore ?? 2))));
  const rawCancelDate = typeof raw.cancellationDate === "string" ? raw.cancellationDate.trim() : "";
  if (rawCancelDate && !isValidDateString(rawCancelDate)) {
    return { error: "Valid cancellation date (YYYY-MM-DD) is required" };
  }
  const cancellationDate = rawCancelDate ? rawCancelDate : null;
  const cancellationDaysBefore = Math.max(0, Math.min(30, Math.round(Number(raw.cancellationDaysBefore ?? 0))));

  const rawPausedAt = typeof raw.pausedAt === "string" ? raw.pausedAt.trim() : "";
  if (rawPausedAt && !isValidDateString(rawPausedAt)) return { error: "Valid paused date (YYYY-MM-DD) is required" };
  const pausedAt = rawPausedAt ? rawPausedAt : null;

  const rawResumeDate = typeof raw.resumeDate === "string" ? raw.resumeDate.trim() : "";
  if (rawResumeDate && !isValidDateString(rawResumeDate)) return { error: "Valid resume date (YYYY-MM-DD) is required" };
  const resumeDate = rawResumeDate ? rawResumeDate : null;

  const rawCanceledAt = typeof raw.canceledAt === "string" ? raw.canceledAt.trim() : "";
  if (rawCanceledAt && !isValidDateString(rawCanceledAt)) return { error: "Valid canceled date (YYYY-MM-DD) is required" };
  const canceledAt = rawCanceledAt ? rawCanceledAt : null;

  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
    : [];

  return {
    data: {
      name,
      iconKey: typeof raw.iconKey === "string" && raw.iconKey.trim() ? raw.iconKey.trim().slice(0, 40) : "generic",
      iconBg: typeof raw.iconBg === "string" && /^#[0-9a-fA-F]{3,8}$/.test(raw.iconBg.trim()) ? raw.iconBg.trim() : "#27272A",
      iconUrl: typeof raw.iconUrl === "string" && raw.iconUrl.trim().startsWith("https://") ? raw.iconUrl.trim().slice(0, 500) : null,
      price: Math.round(price * 100) / 100,
      currency,
      billingCycle,
      intervalDays,
      nextRenewalDate,
      status,
      pausedAt,
      resumeDate,
      canceledAt,
      category: typeof raw.category === "string" && raw.category.trim() ? raw.category.trim().slice(0, 60) : "Other",
      paymentMethod: typeof raw.paymentMethod === "string" && raw.paymentMethod.trim() ? raw.paymentMethod.trim().slice(0, 60) : "Credit Card",
      reminderDaysBefore,
      cancellationDate,
      cancellationDaysBefore,
      autoRenew: raw.autoRenew !== false,
      notes: typeof raw.notes === "string" ? raw.notes.slice(0, 2000) : "",
      tags,
      url: typeof raw.url === "string" && raw.url.trim().startsWith("http") ? raw.url.trim().slice(0, 500) : null,
    },
  };
}

export async function listSubscriptions(env: Env, userId: string): Promise<Subscription[]> {
  const result = await env.DB.prepare(
    `SELECT * FROM subscriptions WHERE user_id = ? ORDER BY next_renewal_date ASC, name ASC`,
  )
    .bind(userId)
    .all<SubscriptionRow>();
  const shares = await loadShares(env, userId);
  return (result.results ?? []).map((row) => ({ ...mapSubscription(row), shares: shares.get(row.id) ?? [] }));
}

async function memberIdsOf(env: Env, userId: string): Promise<Set<string>> {
  return new Set((await listMemberRows(env, userId)).map((m) => m.id));
}

/** One subscription with its split, as the API returns it. */
async function findSubscription(env: Env, userId: string, subId: string): Promise<Subscription | null> {
  const row = await env.DB.prepare(`SELECT * FROM subscriptions WHERE id = ? AND user_id = ?`)
    .bind(subId, userId)
    .first<SubscriptionRow>();
  if (!row) return null;
  return { ...mapSubscription(row), shares: (await loadShares(env, userId)).get(subId) ?? [] };
}

export async function handleListSubscriptions(request: Request, env: Env, user: UserRow): Promise<Response> {
  const subscriptions = await listSubscriptions(env, user.id);
  return json({ subscriptions }, {}, request, env);
}

export async function handleCreateSubscription(request: Request, env: Env, user: UserRow): Promise<Response> {
  const body = await readJsonBody<Partial<SubscriptionInput>>(request);
  if (!body) return apiError(400, "Invalid JSON body", "bad_request", request, env);

  const parsed = sanitizeInput(body);
  if (parsed.error || !parsed.data) return apiError(400, parsed.error ?? "Invalid input", "validation", request, env);
  const d = parsed.data;
  const split = normalizeShares(body.shares ?? [], await memberIdsOf(env, user.id));
  if ("error" in split) return apiError(400, split.error, "validation", request, env);
  const id = crypto.randomUUID();
  const anchorDay = parseDate(d.nextRenewalDate).day;
  const nowIso = new Date().toISOString();
  const today = todayInTimezone(user.timezone);
  const pausedAt = d.status === "paused" ? d.pausedAt ?? today : null;
  const resumeDate = d.status === "paused" ? d.resumeDate : null;
  const canceledAt = d.status === "canceled" ? d.canceledAt ?? today : null;
  const autoRenew = d.status === "canceled" ? false : d.autoRenew;

  await env.DB.prepare(
    `INSERT INTO subscriptions (
      id, user_id, name, icon_key, icon_bg, icon_url, price, currency,
      billing_cycle, interval_days, next_renewal_date, anchor_day, status,
      category, payment_method, reminder_days_before, cancellation_date,
      cancellation_days_before, auto_renew, notes,
      tags_json, url, last_paid_date, paused_at, resume_date, canceled_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      user.id,
      d.name,
      d.iconKey,
      d.iconBg,
      d.iconUrl,
      d.price,
      d.currency,
      d.billingCycle,
      d.intervalDays,
      d.nextRenewalDate,
      anchorDay,
      d.status,
      d.category,
      d.paymentMethod,
      d.reminderDaysBefore,
      d.cancellationDate,
      d.cancellationDaysBefore,
      autoRenew ? 1 : 0,
      d.notes,
      JSON.stringify(d.tags),
      d.url,
      pausedAt,
      resumeDate,
      canceledAt,
      nowIso,
      nowIso,
    )
    .run();
  if (split.shares.length) await env.DB.batch(shareStatements(env, id, split.shares));

  return json({ subscription: await findSubscription(env, user.id, id) }, { status: 201 }, request, env);
}

export async function handleUpdateSubscription(
  request: Request,
  env: Env,
  user: UserRow,
  subId: string,
): Promise<Response> {
  const existing = await env.DB.prepare(`SELECT * FROM subscriptions WHERE id = ? AND user_id = ?`)
    .bind(subId, user.id)
    .first<SubscriptionRow>();
  if (!existing) return apiError(404, "Subscription not found", "not_found", request, env);

  const body = await readJsonBody<Partial<SubscriptionInput>>(request);
  if (!body) return apiError(400, "Invalid JSON body", "bad_request", request, env);

  const merged: Partial<SubscriptionInput> = {
    ...mapSubscription(existing),
    ...body,
  };
  const parsed = sanitizeInput(merged);
  if (parsed.error || !parsed.data) return apiError(400, parsed.error ?? "Invalid input", "validation", request, env);
  const d = parsed.data;
  // Leaving shares out keeps the current split.
  let shares: SubscriptionShare[] | null = null;
  if (body.shares !== undefined) {
    const split = normalizeShares(body.shares, await memberIdsOf(env, user.id));
    if ("error" in split) return apiError(400, split.error, "validation", request, env);
    shares = split.shares;
  }
  const dateChanged = d.nextRenewalDate !== existing.next_renewal_date;
  const anchorDay = dateChanged ? parseDate(d.nextRenewalDate).day : existing.anchor_day ?? parseDate(d.nextRenewalDate).day;
  const nowIso = new Date().toISOString();
  const today = todayInTimezone(user.timezone);

  const pausedAt =
    d.status === "paused"
      ? body.pausedAt !== undefined
        ? d.pausedAt
        : existing.status === "paused"
          ? existing.paused_at ?? today
          : today
      : null;
  const resumeDate = d.status === "paused" ? d.resumeDate : null;
  const canceledAt =
    d.status === "canceled"
      ? body.canceledAt !== undefined
        ? d.canceledAt
        : existing.status === "canceled"
          ? existing.canceled_at ?? today
          : today
      : null;
  const cancellationDate =
    d.status === "canceled" || d.status === "paused"
      ? body.cancellationDate !== undefined
        ? d.cancellationDate
        : null
      : d.cancellationDate;
  const autoRenew =
    d.status === "canceled" && existing.status !== "canceled" && body.autoRenew === undefined
      ? false
      : d.autoRenew;

  await env.DB.prepare(
    `UPDATE subscriptions SET
      name = ?, icon_key = ?, icon_bg = ?, icon_url = ?, price = ?, currency = ?,
      billing_cycle = ?, interval_days = ?, next_renewal_date = ?, anchor_day = ?,
      status = ?, category = ?, payment_method = ?, reminder_days_before = ?,
      cancellation_date = ?, cancellation_days_before = ?,
      auto_renew = ?, notes = ?, tags_json = ?, url = ?,
      paused_at = ?, resume_date = ?, canceled_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
  )
    .bind(
      d.name,
      d.iconKey,
      d.iconBg,
      d.iconUrl,
      d.price,
      d.currency,
      d.billingCycle,
      d.intervalDays,
      d.nextRenewalDate,
      anchorDay,
      d.status,
      d.category,
      d.paymentMethod,
      d.reminderDaysBefore,
      cancellationDate,
      d.cancellationDaysBefore,
      autoRenew ? 1 : 0,
      d.notes,
      JSON.stringify(d.tags),
      d.url,
      pausedAt,
      resumeDate,
      canceledAt,
      nowIso,
      subId,
      user.id,
    )
    .run();
  if (shares) await env.DB.batch(shareStatements(env, subId, shares));

  return json({ subscription: await findSubscription(env, user.id, subId) }, {}, request, env);
}

export async function handleMarkPaid(
  request: Request,
  env: Env,
  user: UserRow,
  subId: string,
): Promise<Response> {
  const existing = await env.DB.prepare(`SELECT * FROM subscriptions WHERE id = ? AND user_id = ?`)
    .bind(subId, user.id)
    .first<SubscriptionRow>();
  if (!existing) return apiError(404, "Subscription not found", "not_found", request, env);

  const sub = mapSubscription(existing);
  const body = await readJsonBody<{ paidDate?: string }>(request);
  const paidDate = body?.paidDate && isValidDateString(body.paidDate)
    ? body.paidDate
    : todayInTimezone(user.timezone);

  const nextDate = stepRenewalDate(
    sub.nextRenewalDate,
    sub.billingCycle,
    1,
    sub.intervalDays,
    sub.anchorDay ?? parseDate(sub.nextRenewalDate).day,
  );
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `UPDATE subscriptions SET last_paid_date = ?, next_renewal_date = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
  )
    .bind(paidDate > (sub.lastPaidDate ?? "") ? paidDate : sub.lastPaidDate, nextDate, nowIso, subId, user.id)
    .run();

  return json({ subscription: await findSubscription(env, user.id, subId) }, {}, request, env);
}

export async function handleDeleteSubscription(
  request: Request,
  env: Env,
  user: UserRow,
  subId: string,
): Promise<Response> {
  const result = await env.DB.prepare(`DELETE FROM subscriptions WHERE id = ? AND user_id = ?`)
    .bind(subId, user.id)
    .run();
  if (!result.meta.changes) {
    return apiError(404, "Subscription not found", "not_found", request, env);
  }
  return json({ ok: true }, {}, request, env);
}

export async function handleExportSubscriptions(request: Request, env: Env, user: UserRow): Promise<Response> {
  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "csv" ? "csv" : "json";
  const subs = await listSubscriptions(env, user.id);
  const members = await listMemberRows(env, user.id);
  const nameOf = (id: string | null) => (id === null ? "You" : members.find((m) => m.id === id)?.name ?? "You");

  if (format === "csv") {
    const header = [
      "name",
      "price",
      "currency",
      "billingCycle",
      "intervalDays",
      "nextRenewalDate",
      "status",
      "category",
      "paymentMethod",
      "reminderDaysBefore",
      "cancellationDate",
      "cancellationDaysBefore",
      "autoRenew",
      "notes",
      "tags",
      "url",
      "iconKey",
      "iconBg",
      "pausedAt",
      "resumeDate",
      "canceledAt",
      "whoPays",
    ].join(",");
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = subs.map((s) =>
      [
        s.name,
        s.price,
        s.currency,
        s.billingCycle,
        s.intervalDays ?? "",
        s.nextRenewalDate,
        s.status,
        s.category,
        s.paymentMethod,
        s.reminderDaysBefore,
        s.cancellationDate ?? "",
        s.cancellationDaysBefore,
        s.autoRenew ? "true" : "false",
        s.notes,
        s.tags.join("|"),
        s.url ?? "",
        s.iconKey,
        s.iconBg,
        s.pausedAt ?? "",
        s.resumeDate ?? "",
        s.canceledAt ?? "",
        s.shares.map((sh) => `${nameOf(sh.memberId)}:${sh.percent}`).join("|"),
      ]
        .map(esc)
        .join(","),
    );
    return new Response([header, ...rows].join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="cadence-subscriptions.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const bundle: ExportBundle = {
    version: 1,
    exportedAt: new Date().toISOString(),
    currency: user.base_currency,
    members: members.map((m) => ({ name: m.name, color: m.color, email: m.email })),
    subscriptions: subs.map(({ id: _i, userId: _u, createdAt: _c, updatedAt: _up, shares, ...rest }) => ({
      ...rest,
      shares: shares.map((sh) => ({ name: nameOf(sh.memberId), percent: sh.percent })),
    })),
  };
  return new Response(JSON.stringify(bundle, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="cadence-backup.json"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function handleImportSubscriptions(request: Request, env: Env, user: UserRow): Promise<Response> {
  const body = await readJsonBody<{
    members?: Array<{ name?: unknown; color?: unknown; email?: unknown }>;
    subscriptions?: Array<Omit<Partial<SubscriptionInput>, "shares"> & { shares?: unknown; lastPaidDate?: string | null }>;
  }>(request);
  if (!body || !Array.isArray(body.subscriptions)) {
    return apiError(400, "Expected { subscriptions: [...] }", "bad_request", request, env);
  }
  const items = body.subscriptions.slice(0, 500);
  const nowIso = new Date().toISOString();
  let imported = 0;
  const skipped: Array<{ index: number; reason: string }> = [];

  // Match members by name and create the missing ones. Imported emails wait for confirmation.
  const members = await listMemberRows(env, user.id);
  for (const item of Array.isArray(body.members) ? body.members : []) {
    const name = cleanMemberName(item?.name);
    if (members.length >= MAX_MEMBERS || memberNameError(name, members)) continue;
    const email = cleanEmail(item.email) ?? null;
    members.push(await insertMember(env, user.id, { name, color: item.color, email }, members.length));
  }
  const idByName = new Map<string, string | null>(members.map((m) => [m.name.toLowerCase(), m.id]));
  idByName.set("you", null);
  const memberIds = new Set(members.map((m) => m.id));

  for (let i = 0; i < items.length; i += 1) {
    const { shares: named, ...item } = items[i] ?? {};
    const parsed = sanitizeInput(item);
    if (parsed.error || !parsed.data) {
      skipped.push({ index: i, reason: parsed.error ?? "Invalid" });
      continue;
    }
    const d = parsed.data;
    // A split naming someone we couldn't create is dropped, leaving the cost with you.
    const split = normalizeShares(
      Array.isArray(named)
        ? named.map((sh) => ({ memberId: idByName.get(String(sh?.name).toLowerCase()), percent: sh?.percent }))
        : [],
      memberIds,
    );
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO subscriptions (
        id, user_id, name, icon_key, icon_bg, icon_url, price, currency,
        billing_cycle, interval_days, next_renewal_date, anchor_day, status,
        category, payment_method, reminder_days_before, cancellation_date,
        cancellation_days_before, auto_renew, notes,
        tags_json, url, last_paid_date, paused_at, resume_date, canceled_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        user.id,
        d.name,
        d.iconKey,
        d.iconBg,
        d.iconUrl,
        d.price,
        d.currency,
        d.billingCycle,
        d.intervalDays,
        d.nextRenewalDate,
        parseDate(d.nextRenewalDate).day,
        d.status,
        d.category,
        d.paymentMethod,
        d.reminderDaysBefore,
        d.cancellationDate,
        d.cancellationDaysBefore,
        d.autoRenew ? 1 : 0,
        d.notes,
        JSON.stringify(d.tags),
        d.url,
        typeof item.lastPaidDate === "string" && isValidDateString(item.lastPaidDate) ? item.lastPaidDate : null,
        d.pausedAt ?? null,
        d.resumeDate ?? null,
        d.canceledAt ?? null,
        nowIso,
        nowIso,
      )
      .run();
    if ("shares" in split && split.shares.length) await env.DB.batch(shareStatements(env, id, split.shares));
    imported += 1;
  }

  return json({ imported, skipped }, { status: 201 }, request, env);
}
