import {
  addDays,
  formatMoney,
  type BillingCycle,
  type GoogleCalendarStatus,
  type GoogleCalendarSyncResult,
  type Subscription,
} from "@cadence/shared";
import { decryptSecretJson, encryptSecretJson, randomToken, sha256Base64Url } from "./crypto.ts";
import { apiError, json, readJsonBody } from "./http.ts";
import { listSubscriptions } from "./subscriptions.ts";
import type { Env, UserRow } from "./types.ts";

const GCAL_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
const GCAL_API_BASE = "https://www.googleapis.com/calendar/v3";
const DEFAULT_CALENDAR_NAME = "Flipdue Renewals";

interface ConnectionRow {
  user_id: string;
  google_email: string | null;
  calendar_id: string;
  calendar_summary: string;
  refresh_token_enc: string;
  auto_sync: number;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

interface EventMapRow {
  subscription_id: string;
  user_id: string;
  calendar_id: string;
  event_id: string;
  synced_hash: string;
  updated_at: string;
}

interface GcalStateRow {
  state_hash: string;
  user_id: string;
  verifier: string;
  mode: string;
  native_redirect: string | null;
  expires_at: number;
}

function resolveOrigin(request: Request, env: Env): string {
  const reqUrl = new URL(request.url);
  if (reqUrl.hostname === "localhost" || reqUrl.hostname === "127.0.0.1") {
    return reqUrl.origin;
  }
  return env.APP_ORIGIN || reqUrl.origin;
}

function isAllowedNativeRedirect(target: string, env: Env): boolean {
  const allowed = (env.NATIVE_REDIRECT_SCHEMES ?? "cadence://,exp://")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.some((prefix) => target.startsWith(prefix))) return true;
  return target.startsWith("http://127.0.0.1:") || target.startsWith("http://localhost:");
}

export function buildRrule(cycle: BillingCycle, intervalDays?: number | null): string {
  switch (cycle) {
    case "weekly":
      return "RRULE:FREQ=WEEKLY";
    case "biweekly":
      return "RRULE:FREQ=WEEKLY;INTERVAL=2";
    case "monthly":
      return "RRULE:FREQ=MONTHLY";
    case "quarterly":
      return "RRULE:FREQ=MONTHLY;INTERVAL=3";
    case "semiannual":
      return "RRULE:FREQ=MONTHLY;INTERVAL=6";
    case "yearly":
      return "RRULE:FREQ=YEARLY";
    case "custom":
      return `RRULE:FREQ=DAILY;INTERVAL=${Math.max(1, Math.min(3650, Math.round(intervalDays ?? 30)))}`;
  }
}

export function buildGoogleCalendarEventBody(sub: Subscription, timezone: string) {
  const priceLabel = formatMoney(sub.price, sub.currency);
  const description = [
    `Price: ${priceLabel} (${sub.billingCycle})`,
    `Status: ${sub.status}`,
    `Category: ${sub.category}`,
    `Payment method: ${sub.paymentMethod}`,
    sub.url ? `Manage: ${sub.url}` : "",
    sub.notes ? `\nNotes:\n${sub.notes}` : "",
    "\nSynced by Flipdue Renewal Tracker",
  ]
    .filter(Boolean)
    .join("\n");

  const reminders =
    sub.reminderDaysBefore > 0
      ? {
          useDefault: false,
          overrides: [
            {
              method: "popup",
              // Google Calendar popup reminders cap at 40320 minutes (4 weeks)
              minutes: Math.min(40320, sub.reminderDaysBefore * 1440),
            },
          ],
        }
      : { useDefault: false, overrides: [] };

  return {
    summary: `${sub.name} — ${priceLabel}`,
    description,
    start: { date: sub.nextRenewalDate, timeZone: timezone || "UTC" },
    end: { date: addDays(sub.nextRenewalDate, 1), timeZone: timezone || "UTC" },
    recurrence: [buildRrule(sub.billingCycle, sub.intervalDays)],
    transparency: "transparent",
    reminders,
    extendedProperties: {
      private: {
        cadenceSubId: sub.id,
      },
    },
  };
}

export async function computeEventSyncHash(sub: Subscription, timezone: string): Promise<string> {
  const canonical = JSON.stringify({
    name: sub.name,
    price: sub.price,
    currency: sub.currency,
    billingCycle: sub.billingCycle,
    intervalDays: sub.intervalDays,
    nextRenewalDate: sub.nextRenewalDate,
    status: sub.status,
    category: sub.category,
    paymentMethod: sub.paymentMethod,
    reminderDaysBefore: sub.reminderDaysBefore,
    notes: sub.notes,
    url: sub.url,
    timezone,
  });
  return sha256Base64Url(canonical);
}

async function refreshGoogleAccessToken(refreshToken: string, env: Env): Promise<string> {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth secrets are not configured.");
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Google token refresh failed (${res.status})${errText.includes("invalid_grant") ? " — please reconnect Google Calendar." : ""}`);
  }
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("Google did not return an access token.");
  return data.access_token;
}

async function createSecondaryCalendar(accessToken: string, timezone: string): Promise<{ id: string; summary: string }> {
  const res = await fetch(`${GCAL_API_BASE}/calendars`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      summary: DEFAULT_CALENDAR_NAME,
      description: "Automatic subscription renewal reminders synced from Flipdue.",
      timeZone: timezone || "UTC",
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    if (res.status === 403 && detail.toLowerCase().includes("has not been used")) {
      throw new Error("Enable the Google Calendar API in Google Cloud Console, then retry.");
    }
    throw new Error(`Could not create Google Calendar (${res.status}).`);
  }
  const created = (await res.json()) as { id: string; summary?: string };
  return { id: created.id, summary: created.summary ?? DEFAULT_CALENDAR_NAME };
}

export async function handleGcalStatus(request: Request, env: Env, user: UserRow): Promise<Response> {
  const conn = await env.DB.prepare(`SELECT * FROM google_calendar_connections WHERE user_id = ?`)
    .bind(user.id)
    .first<ConnectionRow>();

  if (!conn) {
    const status: GoogleCalendarStatus = {
      connected: false,
      googleEmail: null,
      calendarId: null,
      calendarSummary: null,
      autoSync: false,
      lastSyncedAt: null,
      lastError: null,
      syncedCount: 0,
    };
    return json(status, {}, request, env);
  }

  const countRow = await env.DB.prepare(`SELECT COUNT(*) as cnt FROM google_calendar_events WHERE user_id = ?`)
    .bind(user.id)
    .first<{ cnt: number }>();

  const status: GoogleCalendarStatus = {
    connected: true,
    googleEmail: conn.google_email,
    calendarId: conn.calendar_id,
    calendarSummary: conn.calendar_summary,
    autoSync: conn.auto_sync === 1,
    lastSyncedAt: conn.last_synced_at,
    lastError: conn.last_error,
    syncedCount: countRow?.cnt ?? 0,
  };
  return json(status, {}, request, env);
}

export async function handleGcalStart(request: Request, env: Env, user: UserRow): Promise<Response> {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return apiError(503, "Google OAuth secrets are not configured on the Worker.", "oauth_not_configured", request, env);
  }

  const body = await readJsonBody<{ mode?: string; redirectUri?: string }>(request);
  const mode = body?.mode === "native" ? "native" : "web";
  const nativeRedirect = mode === "native" ? body?.redirectUri?.trim() ?? "" : null;
  if (mode === "native" && (!nativeRedirect || !isAllowedNativeRedirect(nativeRedirect, env))) {
    return apiError(400, "Invalid native redirect URI", "invalid_redirect", request, env);
  }

  const origin = resolveOrigin(request, env);
  const callback = `${origin}/api/auth/callback`; // Reuses existing OAuth redirect URI!
  const state = randomToken(24);
  const stateHash = await sha256Base64Url(state);
  const verifier = randomToken(32);
  const challenge = await sha256Base64Url(verifier);
  const nowSec = Math.floor(Date.now() / 1000);

  await env.DB.prepare(
    `INSERT INTO gcal_oauth_states (state_hash, user_id, verifier, mode, native_redirect, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(stateHash, user.id, verifier, mode, nativeRedirect, nowSec + 600, nowSec)
    .run();

  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", clientId);
  googleUrl.searchParams.set("redirect_uri", callback);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", GCAL_SCOPE);
  googleUrl.searchParams.set("access_type", "offline");
  googleUrl.searchParams.set("prompt", "consent");
  googleUrl.searchParams.set("login_hint", user.email);
  googleUrl.searchParams.set("state", state);
  googleUrl.searchParams.set("code_challenge", challenge);
  googleUrl.searchParams.set("code_challenge_method", "S256");

  return json({ authUrl: googleUrl.toString() }, {}, request, env);
}

/**
 * Checks if an incoming /api/auth/callback belongs to a Google Calendar connection flow.
 * Returns null if the state is NOT a calendar state (so normal login callback proceeds).
 */
export async function tryHandleGcalCallback(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  if (!state) return null;

  const stateHash = await sha256Base64Url(state);
  const nowSec = Math.floor(Date.now() / 1000);
  const saved = await env.DB.prepare(
    `SELECT * FROM gcal_oauth_states WHERE state_hash = ? AND expires_at > ?`,
  )
    .bind(stateHash, nowSec)
    .first<GcalStateRow>();

  if (!saved) return null;
  await env.DB.prepare(`DELETE FROM gcal_oauth_states WHERE state_hash = ?`).bind(stateHash).run();

  const origin = resolveOrigin(request, env);
  const redirectResult = (status: string, message?: string) => {
    if (saved.mode === "native" && saved.native_redirect) {
      const target = new URL(saved.native_redirect);
      target.searchParams.set("gcal", status);
      if (message) target.searchParams.set("msg", message.slice(0, 140));
      return Response.redirect(target.toString(), 303);
    }
    const target = new URL(origin);
    target.searchParams.set("tab", "settings");
    target.searchParams.set("gcal", status);
    if (message) target.searchParams.set("gcalMsg", message.slice(0, 160));
    return Response.redirect(target.toString(), 303);
  };

  if (url.searchParams.get("error")) {
    return redirectResult("cancelled");
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return redirectResult("error", "Missing authorization code from Google.");
  }

  const user = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(saved.user_id).first<UserRow>();
  if (!user) return redirectResult("error", "Account not found.");

  try {
    const clientId = env.GOOGLE_CLIENT_ID?.trim() ?? "";
    const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        code_verifier: saved.verifier,
        grant_type: "authorization_code",
        redirect_uri: `${origin}/api/auth/callback`,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });

    if (!tokenRes.ok) {
      return redirectResult("error", `Token exchange failed (${tokenRes.status}).`);
    }

    const tokens = (await tokenRes.json()) as { access_token?: string; refresh_token?: string; scope?: string };
    if (!tokens.access_token) {
      return redirectResult("error", "Google did not return an access token.");
    }

    // Keep existing refresh_token if Google omitted one on re-consent
    const existingConn = await env.DB.prepare(
      `SELECT * FROM google_calendar_connections WHERE user_id = ?`,
    )
      .bind(user.id)
      .first<ConnectionRow>();

    let refreshToken = tokens.refresh_token ?? "";
    if (!refreshToken && existingConn) {
      const dec = await decryptSecretJson(existingConn.refresh_token_enc, env.ENCRYPTION_KEY);
      refreshToken = dec.refreshToken ?? "";
    }
    if (!refreshToken) {
      return redirectResult("error", "Google did not grant offline access. Please reconnect and allow access.");
    }

    let calendarId = existingConn?.calendar_id ?? "";
    let calendarSummary = existingConn?.calendar_summary ?? DEFAULT_CALENDAR_NAME;
    if (calendarId) {
      const checkRes = await fetch(`${GCAL_API_BASE}/calendars/${encodeURIComponent(calendarId)}`, {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      if (!checkRes.ok) calendarId = "";
    }
    if (!calendarId) {
      const created = await createSecondaryCalendar(tokens.access_token, user.timezone);
      calendarId = created.id;
      calendarSummary = created.summary;
    }

    const encrypted = await encryptSecretJson({ refreshToken }, env.ENCRYPTION_KEY);
    const nowIso = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO google_calendar_connections (
        user_id, google_email, calendar_id, calendar_summary, refresh_token_enc, auto_sync, last_synced_at, last_error, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 1, NULL, NULL, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        google_email = excluded.google_email,
        calendar_id = excluded.calendar_id,
        calendar_summary = excluded.calendar_summary,
        refresh_token_enc = excluded.refresh_token_enc,
        last_error = NULL,
        updated_at = excluded.updated_at`,
    )
      .bind(user.id, user.email, calendarId, calendarSummary, encrypted, nowIso, nowIso)
      .run();

    // Trigger an initial sync right away!
    await syncUserGoogleCalendar(env, user, tokens.access_token);
    return redirectResult("connected");
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not connect Google Calendar.";
    console.error("Google Calendar connect error:", msg);
    return redirectResult("error", msg);
  }
}

export async function syncUserGoogleCalendar(
  env: Env,
  user: UserRow,
  providedAccessToken?: string,
): Promise<GoogleCalendarSyncResult> {
  const conn = await env.DB.prepare(`SELECT * FROM google_calendar_connections WHERE user_id = ?`)
    .bind(user.id)
    .first<ConnectionRow>();
  if (!conn) throw new Error("Google Calendar is not connected.");

  const nowIso = new Date().toISOString();
  try {
    let accessToken = providedAccessToken;
    if (!accessToken) {
      const secrets = await decryptSecretJson(conn.refresh_token_enc, env.ENCRYPTION_KEY);
      if (!secrets.refreshToken) throw new Error("Stored Google refresh token is missing. Please reconnect.");
      accessToken = await refreshGoogleAccessToken(secrets.refreshToken, env);
    }

    // Verify secondary calendar still exists; recreate if deleted by the user
    let calendarId = conn.calendar_id;
    const calCheck = await fetch(`${GCAL_API_BASE}/calendars/${encodeURIComponent(calendarId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (calCheck.status === 404) {
      const created = await createSecondaryCalendar(accessToken, user.timezone);
      calendarId = created.id;
      await env.DB.prepare(
        `UPDATE google_calendar_connections SET calendar_id = ?, calendar_summary = ?, updated_at = ? WHERE user_id = ?`,
      )
        .bind(calendarId, created.summary, nowIso, user.id)
        .run();
      await env.DB.prepare(`DELETE FROM google_calendar_events WHERE user_id = ?`).bind(user.id).run();
    } else if (!calCheck.ok) {
      const detail = await calCheck.text().catch(() => "");
      if (calCheck.status === 403 && detail.toLowerCase().includes("has not been used")) {
        throw new Error("Enable the Google Calendar API in Google Cloud Console, then retry.");
      }
      throw new Error(`Google Calendar API error (${calCheck.status}).`);
    }

    const subs = await listSubscriptions(env, user.id);
    const activeSubs = subs.filter((s) => s.status === "active" || s.status === "trial");
    const activeIds = new Set(activeSubs.map((s) => s.id));

    const existingMapsRes = await env.DB.prepare(`SELECT * FROM google_calendar_events WHERE user_id = ?`)
      .bind(user.id)
      .all<EventMapRow>();
    const mapBySubId = new Map<string, EventMapRow>();
    for (const row of existingMapsRes.results ?? []) {
      mapBySubId.set(row.subscription_id, row);
    }

    let created = 0;
    let updated = 0;
    let deleted = 0;
    let skipped = 0;

    // 1. Delete events for paused / canceled / deleted subscriptions
    for (const [subId, row] of mapBySubId.entries()) {
      if (activeIds.has(subId)) continue;
      const delRes = await fetch(
        `${GCAL_API_BASE}/calendars/${encodeURIComponent(row.calendar_id)}/events/${encodeURIComponent(row.event_id)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      if (delRes.ok || delRes.status === 404 || delRes.status === 410) {
        await env.DB.prepare(`DELETE FROM google_calendar_events WHERE subscription_id = ?`).bind(subId).run();
        deleted += 1;
      }
    }

    // 2. Create or update events for active / trial subscriptions
    for (const sub of activeSubs) {
      const syncHash = await computeEventSyncHash(sub, user.timezone);
      const existing = mapBySubId.get(sub.id);
      if (existing && existing.calendar_id === calendarId && existing.synced_hash === syncHash) {
        skipped += 1;
        continue;
      }

      const eventBody = buildGoogleCalendarEventBody(sub, user.timezone);
      if (existing && existing.calendar_id === calendarId) {
        const putRes = await fetch(
          `${GCAL_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(existing.event_id)}`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(eventBody),
          },
        );
        if (putRes.ok) {
          await env.DB.prepare(
            `UPDATE google_calendar_events SET synced_hash = ?, updated_at = ? WHERE subscription_id = ?`,
          )
            .bind(syncHash, nowIso, sub.id)
            .run();
          updated += 1;
          continue;
        }
        if (putRes.status !== 404 && putRes.status !== 410) {
          throw new Error(`Failed updating event for ${sub.name} (${putRes.status}).`);
        }
      }

      const postRes = await fetch(`${GCAL_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventBody),
      });
      if (!postRes.ok) {
        throw new Error(`Failed creating event for ${sub.name} (${postRes.status}).`);
      }
      const createdEvent = (await postRes.json()) as { id: string };
      await env.DB.prepare(
        `INSERT INTO google_calendar_events (subscription_id, user_id, calendar_id, event_id, synced_hash, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(subscription_id) DO UPDATE SET
           calendar_id = excluded.calendar_id,
           event_id = excluded.event_id,
           synced_hash = excluded.synced_hash,
           updated_at = excluded.updated_at`,
      )
        .bind(sub.id, user.id, calendarId, createdEvent.id, syncHash, nowIso)
        .run();
      created += 1;
    }

    await env.DB.prepare(
      `UPDATE google_calendar_connections SET last_synced_at = ?, last_error = NULL, updated_at = ? WHERE user_id = ?`,
    )
      .bind(nowIso, nowIso, user.id)
      .run();

    return { created, updated, deleted, skipped, calendarId, lastSyncedAt: nowIso };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed.";
    await env.DB.prepare(
      `UPDATE google_calendar_connections SET last_error = ?, updated_at = ? WHERE user_id = ?`,
    )
      .bind(message, nowIso, user.id)
      .run();
    throw err;
  }
}

export async function handleGcalSync(request: Request, env: Env, user: UserRow): Promise<Response> {
  try {
    const result = await syncUserGoogleCalendar(env, user);
    return json(result, {}, request, env);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Google Calendar sync failed.";
    return apiError(502, message, "sync_failed", request, env);
  }
}

export async function handleGcalUpdate(request: Request, env: Env, user: UserRow): Promise<Response> {
  const body = await readJsonBody<{ autoSync?: boolean }>(request);
  const autoSync = body?.autoSync ? 1 : 0;
  const result = await env.DB.prepare(
    `UPDATE google_calendar_connections SET auto_sync = ?, updated_at = ? WHERE user_id = ?`,
  )
    .bind(autoSync, new Date().toISOString(), user.id)
    .run();
  if (!result.meta.changes) return apiError(404, "Google Calendar is not connected.", "not_found", request, env);
  return json({ ok: true, autoSync: autoSync === 1 }, {}, request, env);
}

export async function handleGcalDisconnect(request: Request, env: Env, user: UserRow): Promise<Response> {
  const url = new URL(request.url);
  const deleteCalendar = url.searchParams.get("deleteCalendar") === "true";

  if (deleteCalendar) {
    const conn = await env.DB.prepare(`SELECT * FROM google_calendar_connections WHERE user_id = ?`)
      .bind(user.id)
      .first<ConnectionRow>();
    if (conn) {
      try {
        const secrets = await decryptSecretJson(conn.refresh_token_enc, env.ENCRYPTION_KEY);
        if (secrets.refreshToken) {
          const accessToken = await refreshGoogleAccessToken(secrets.refreshToken, env);
          await fetch(`${GCAL_API_BASE}/calendars/${encodeURIComponent(conn.calendar_id)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${accessToken}` },
          });
        }
      } catch {
        // Ignore remote deletion failures on disconnect
      }
    }
  }

  await env.DB.prepare(`DELETE FROM google_calendar_events WHERE user_id = ?`).bind(user.id).run();
  await env.DB.prepare(`DELETE FROM google_calendar_connections WHERE user_id = ?`).bind(user.id).run();
  return json({ ok: true }, {}, request, env);
}

/**
 * Triggers a non-blocking background sync after subscription mutations when auto_sync is enabled.
 */
export function scheduleAutoSyncIfConnected(
  env: Env,
  user: UserRow,
  ctx: ExecutionContext,
): void {
  ctx.waitUntil(
    (async () => {
      const conn = await env.DB.prepare(
        `SELECT auto_sync FROM google_calendar_connections WHERE user_id = ?`,
      )
        .bind(user.id)
        .first<{ auto_sync: number }>();
      if (!conn || conn.auto_sync !== 1) return;
      await syncUserGoogleCalendar(env, user);
    })().catch((err) => {
      console.warn("Background Google Calendar auto-sync failed:", err instanceof Error ? err.message : "unknown");
    }),
  );
}
