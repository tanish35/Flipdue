import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { UserProfile } from "@cadence/shared";
import { randomToken, sha256Base64Url } from "./crypto.ts";
import { tryHandleGcalCallback } from "./google-calendar.ts";
import { apiError, buildCookie, json, parseCookies, readJsonBody } from "./http.ts";
import type { Env, UserRow } from "./types.ts";
import { pushConfigured } from "./webpush.ts";

const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 90; // 90 days
const OAUTH_TTL_SECONDS = 60 * 10;

function isSecureRequest(request: Request, env: Env): boolean {
  const url = new URL(request.url);
  return url.protocol === "https:" && !env.APP_ORIGIN.startsWith("http://localhost");
}

function sessionCookieName(secure: boolean): string {
  return secure ? "__Host-cadence_session" : "cadence_session";
}

function oauthCookieName(secure: boolean): string {
  return secure ? "__Host-cadence_oauth" : "cadence_oauth";
}

function resolveOrigin(request: Request, env: Env): string {
  const reqUrl = new URL(request.url);
  if (reqUrl.hostname === "localhost" || reqUrl.hostname === "127.0.0.1") {
    return reqUrl.origin;
  }
  return env.APP_ORIGIN || reqUrl.origin;
}

export function mapUser(row: UserRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url,
    baseCurrency: row.base_currency,
    monthlyBudget: row.monthly_budget,
    timezone: row.timezone,
    reminderHour: row.reminder_hour,
    reminderMinute: row.reminder_minute,
    icsToken: row.ics_token,
    upiId: row.upi_id ?? null,
    createdAt: row.created_at,
  };
}

function isAllowedNativeRedirect(target: string, env: Env): boolean {
  const allowed = (env.NATIVE_REDIRECT_SCHEMES ?? "cadence://,exp://")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.some((prefix) => target.startsWith(prefix))) return true;
  // Allow localhost loopback for Tauri desktop dev
  if (target.startsWith("http://127.0.0.1:") || target.startsWith("http://localhost:")) return true;
  return false;
}

export async function getSessionUser(request: Request, env: Env): Promise<UserRow | null> {
  const secure = isSecureRequest(request, env);
  let rawToken: string | null = null;

  const authHeader = request.headers.get("Authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    rawToken = authHeader.slice(7).trim();
  }

  if (!rawToken) {
    const cookies = parseCookies(request.headers.get("Cookie"));
    rawToken = cookies[sessionCookieName(secure)] ?? cookies.cadence_session ?? null;
  }

  if (!rawToken || rawToken.length < 16) return null;

  const idHash = await sha256Base64Url(rawToken);
  const nowSec = Math.floor(Date.now() / 1000);

  const row = await env.DB.prepare(
    `SELECT u.*
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.id_hash = ? AND s.expires_at > ?`,
  )
    .bind(idHash, nowSec)
    .first<UserRow>();

  return row ?? null;
}

export async function createSession(
  env: Env,
  userId: string,
  clientType: "web" | "native",
): Promise<string> {
  const rawToken = randomToken(32);
  const idHash = await sha256Base64Url(rawToken);
  const nowSec = Math.floor(Date.now() / 1000);
  await env.DB.prepare(
    `INSERT INTO sessions (id_hash, user_id, client_type, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  )
    .bind(idHash, userId, clientType, nowSec + SESSION_TTL_SECONDS, nowSec)
    .run();
  return rawToken;
}

export async function handleAuthStart(request: Request, env: Env): Promise<Response> {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const origin = resolveOrigin(request, env);
  const secure = isSecureRequest(request, env);

  if (!clientId || !clientSecret) {
    const reqUrl = new URL(request.url);
    if (reqUrl.searchParams.get("mode") === "native") {
      return apiError(503, "Google OAuth secrets are not configured on the Worker yet.", "oauth_not_configured", request, env);
    }
    return Response.redirect(`${origin}/?authError=setup`, 303);
  }

  const reqUrl = new URL(request.url);
  const mode = reqUrl.searchParams.get("mode") === "native" ? "native" : "web";
  const nativeRedirect = mode === "native" ? reqUrl.searchParams.get("redirect_uri") ?? "" : "";
  if (mode === "native" && !isAllowedNativeRedirect(nativeRedirect, env)) {
    return apiError(400, "Invalid native redirect URI", "invalid_redirect", request, env);
  }

  const state = randomToken(24);
  const verifier = randomToken(32);
  const nonce = randomToken(24);
  const challenge = await sha256Base64Url(verifier);
  const callback = `${origin}/api/auth/callback`;

  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", clientId);
  googleUrl.searchParams.set("redirect_uri", callback);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("prompt", "select_account");
  googleUrl.searchParams.set("state", state);
  googleUrl.searchParams.set("nonce", nonce);
  googleUrl.searchParams.set("code_challenge", challenge);
  googleUrl.searchParams.set("code_challenge_method", "S256");

  const cookiePayload = JSON.stringify({ state, verifier, nonce, mode, nativeRedirect });
  const encodedPayload = btoa(cookiePayload).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

  return new Response(null, {
    status: 303,
    headers: {
      Location: googleUrl.toString(),
      "Cache-Control": "no-store",
      "Set-Cookie": buildCookie(oauthCookieName(secure), encodedPayload, {
        maxAge: OAUTH_TTL_SECONDS,
        secure,
        httpOnly: true,
        sameSite: "Lax",
      }),
    },
  });
}

function redirectClearOauth(location: string, secure: boolean): Response {
  return new Response(null, {
    status: 303,
    headers: {
      Location: location,
      "Cache-Control": "no-store",
      "Set-Cookie": buildCookie(oauthCookieName(secure), "", {
        maxAge: 0,
        secure,
        httpOnly: true,
        sameSite: "Lax",
      }),
    },
  });
}

/** Finds or creates the account for a verified Google ID token. */
async function upsertGoogleUser(env: Env, payload: JWTPayload): Promise<UserRow | null> {
  const sub = payload.sub!;
  const email = (payload.email as string).toLowerCase().trim();
  const name = typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : email.split("@")[0] ?? "User";
  const avatarUrl = typeof payload.picture === "string" ? payload.picture : null;
  const nowIso = new Date().toISOString();

  const existing = await env.DB.prepare(`SELECT * FROM users WHERE google_sub = ? OR email = ?`)
    .bind(sub, email)
    .first<UserRow>();
  if (existing) {
    await env.DB.prepare(`UPDATE users SET google_sub = ?, name = ?, avatar_url = ?, updated_at = ? WHERE id = ?`)
      .bind(sub, name, avatarUrl, nowIso, existing.id)
      .run();
    return existing;
  }

  const userId = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO users (id, google_sub, email, name, avatar_url, base_currency, timezone, reminder_hour, ics_token, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'USD', 'UTC', 10, ?, ?, ?)`,
  )
    .bind(userId, sub, email, name, avatarUrl, randomToken(24), nowIso, nowIso)
    .run();
  return env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(userId).first<UserRow>();
}

/** Sign-in from the phone's own account sheet: the app hands over Google's ID token. */
export async function handleAuthGoogleNative(request: Request, env: Env): Promise<Response> {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) return apiError(503, "Google sign-in is not configured.", "oauth_not_configured", request, env);
  const body = await readJsonBody<{ idToken?: string }>(request);
  if (!body?.idToken) return apiError(400, "Missing ID token", "bad_request", request, env);

  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(body.idToken, GOOGLE_JWKS, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
    }));
  } catch {
    return apiError(401, "Google sign-in could not be verified", "invalid_token", request, env);
  }
  if (!payload.sub || typeof payload.email !== "string" || !payload.email_verified) {
    return apiError(401, "Google sign-in could not be verified", "invalid_token", request, env);
  }

  const user = await upsertGoogleUser(env, payload);
  if (!user) return apiError(500, "Could not load your account", "user", request, env);
  const token = await createSession(env, user.id, "native");
  return json({ token, user: mapUser(user) }, {}, request, env);
}

export async function handleAuthCallback(request: Request, env: Env): Promise<Response> {
  // Handle Google Calendar direct-sync OAuth callback if state matches gcal_oauth_states
  const gcalResponse = await tryHandleGcalCallback(request, env);
  if (gcalResponse) return gcalResponse;

  const origin = resolveOrigin(request, env);
  const secure = isSecureRequest(request, env);
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return redirectClearOauth(`${origin}/?authError=setup`, secure);
  }

  const cookies = parseCookies(request.headers.get("Cookie"));
  const rawCookie = cookies[oauthCookieName(secure)] ?? cookies.cadence_oauth;
  if (!rawCookie) {
    return redirectClearOauth(`${origin}/?authError=state`, secure);
  }

  let saved: { state: string; verifier: string; nonce: string; mode: string; nativeRedirect: string };
  try {
    const padded = rawCookie.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((rawCookie.length + 3) % 4);
    saved = JSON.parse(atob(padded));
  } catch {
    return redirectClearOauth(`${origin}/?authError=state`, secure);
  }

  const url = new URL(request.url);
  const returnedState = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const oauthErr = url.searchParams.get("error");
  if (oauthErr || !code || !returnedState || returnedState !== saved.state) {
    return redirectClearOauth(`${origin}/?authError=cancelled`, secure);
  }

  try {
    const callback = `${origin}/api/auth/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        code_verifier: saved.verifier,
        grant_type: "authorization_code",
        redirect_uri: callback,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });

    if (!tokenRes.ok) {
      return redirectClearOauth(`${origin}/?authError=exchange`, secure);
    }

    const tokens = (await tokenRes.json()) as { id_token?: string };
    if (!tokens.id_token) {
      return redirectClearOauth(`${origin}/?authError=exchange`, secure);
    }

    const { payload } = await jwtVerify(tokens.id_token, GOOGLE_JWKS, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
    });

    if (payload.nonce !== saved.nonce || !payload.sub || typeof payload.email !== "string" || !payload.email_verified) {
      return redirectClearOauth(`${origin}/?authError=verify`, secure);
    }

    const user = await upsertGoogleUser(env, payload);
    if (!user) {
      return redirectClearOauth(`${origin}/?authError=user`, secure);
    }

    // Native (Expo iOS/Android or Tauri desktop) exchanges a short-lived one-time code for a Bearer token
    if (saved.mode === "native" && saved.nativeRedirect && isAllowedNativeRedirect(saved.nativeRedirect, env)) {
      const oneTimeCode = randomToken(24);
      const codeHash = await sha256Base64Url(oneTimeCode);
      const nowSec = Math.floor(Date.now() / 1000);
      await env.DB.prepare(
        `INSERT INTO oauth_codes (code_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`,
      )
        .bind(codeHash, user.id, nowSec + 120, nowSec)
        .run();
      const target = new URL(saved.nativeRedirect);
      target.searchParams.set("code", oneTimeCode);
      return redirectClearOauth(target.toString(), secure);
    }

    const sessionToken = await createSession(env, user.id, "web");
    const headers = new Headers({
      Location: `${origin}/`,
      "Cache-Control": "no-store",
    });
    headers.append(
      "Set-Cookie",
      buildCookie(oauthCookieName(secure), "", { maxAge: 0, secure, httpOnly: true, sameSite: "Lax" }),
    );
    headers.append(
      "Set-Cookie",
      buildCookie(sessionCookieName(secure), sessionToken, {
        maxAge: SESSION_TTL_SECONDS,
        secure,
        httpOnly: true,
        sameSite: "Lax",
      }),
    );
    return new Response(null, { status: 303, headers });
  } catch (err) {
    console.error("Google OAuth callback error", err instanceof Error ? err.message : "unknown");
    return redirectClearOauth(`${origin}/?authError=verify`, secure);
  }
}

export async function handleAuthExchange(request: Request, env: Env): Promise<Response> {
  const body = await readJsonBody<{ code?: string }>(request);
  const code = body?.code?.trim();
  if (!code) {
    return apiError(400, "Missing code", "bad_request", request, env);
  }

  const codeHash = await sha256Base64Url(code);
  const nowSec = Math.floor(Date.now() / 1000);

  const row = await env.DB.prepare(
    `SELECT code_hash, user_id FROM oauth_codes WHERE code_hash = ? AND expires_at > ?`,
  )
    .bind(codeHash, nowSec)
    .first<{ code_hash: string; user_id: string }>();

  if (!row) {
    return apiError(401, "Invalid or expired sign-in code", "invalid_code", request, env);
  }

  await env.DB.prepare(`DELETE FROM oauth_codes WHERE code_hash = ?`).bind(codeHash).run();
  const user = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(row.user_id).first<UserRow>();
  if (!user) {
    return apiError(404, "User not found", "not_found", request, env);
  }

  const token = await createSession(env, user.id, "native");
  return json({ token, user: mapUser(user) }, {}, request, env);
}

export async function handleLogout(request: Request, env: Env): Promise<Response> {
  const secure = isSecureRequest(request, env);
  const authHeader = request.headers.get("Authorization");
  let rawToken: string | null = null;
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    rawToken = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(request.headers.get("Cookie"));
    rawToken = cookies[sessionCookieName(secure)] ?? cookies.cadence_session ?? null;
  }

  if (rawToken) {
    const idHash = await sha256Base64Url(rawToken);
    await env.DB.prepare(`DELETE FROM sessions WHERE id_hash = ?`).bind(idHash).run();
  }

  return json(
    { ok: true },
    {
      headers: {
        "Set-Cookie": buildCookie(sessionCookieName(secure), "", {
          maxAge: 0,
          secure,
          httpOnly: true,
          sameSite: "Lax",
        }),
      },
    },
    request,
    env,
  );
}

export function handleAuthStatus(request: Request, env: Env): Response {
  const configured = Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
  const origin = resolveOrigin(request, env);
  // The client ID is public; the Android app needs it to ask Google for an ID token.
  const googleClientId = env.GOOGLE_CLIENT_ID?.trim() || null;
  const vapidPublicKey = pushConfigured(env) ? env.VAPID_PUBLIC_KEY!.trim() : null;
  return json({ configured, callbackUrl: `${origin}/api/auth/callback`, googleClientId, vapidPublicKey }, {}, request, env);
}
