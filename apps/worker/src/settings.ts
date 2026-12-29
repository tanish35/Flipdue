import { formatMoney, type NotificationChannelType, type Subscription } from "@cadence/shared";
import { decryptSecretJson, encryptSecretJson, randomToken, sha256Base64Url } from "./crypto.ts";
import { mapUser } from "./auth.ts";
import { resolveEmail } from "./email.ts";
import { renderEmail } from "./emailTemplate.ts";
import { apiError, isValidHttpUrl, json, readJsonBody } from "./http.ts";
import type { Env, NotificationChannelRow, UserRow } from "./types.ts";
import { PushExpiredError, sendWebPush } from "./webpush.ts";

const VALID_TYPES = new Set<NotificationChannelType>(["telegram", "discord", "webhook", "email", "push"]);

function safeChannel(row: NotificationChannelRow) {
  let config: Record<string, string> = {};
  try {
    config = JSON.parse(row.config_json) as Record<string, string>;
  } catch {
    config = {};
  }
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as NotificationChannelType,
    label: row.label,
    enabled: row.enabled === 1,
    config,
    hasSecrets: Boolean(row.secret_enc),
    lastTestedAt: row.last_tested_at,
    lastError: row.last_error,
    createdAt: row.created_at,
  };
}

export async function sendChannelMessage(
  env: Env,
  accountEmail: string,
  channel: NotificationChannelRow,
  secrets: Record<string, string>,
  subject: string,
  text: string,
  subscription?: Subscription,
): Promise<void> {
  let config: Record<string, string> = {};
  try {
    config = JSON.parse(channel.config_json) as Record<string, string>;
  } catch {
    config = {};
  }

  if (channel.type === "telegram") {
    const botToken = secrets.botToken?.trim();
    const chatId = config.chatId?.trim();
    if (!botToken || !chatId) throw new Error("Telegram bot token and chat ID are required");
    const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: `${subject}\n${text}`, disable_web_page_preview: true }),
    });
    if (!res.ok) throw new Error(`Telegram API returned ${res.status}`);
    return;
  }

  if (channel.type === "discord") {
    const webhookUrl = secrets.webhookUrl?.trim();
    if (!webhookUrl || !isValidHttpUrl(webhookUrl)) throw new Error("Valid Discord webhook URL is required");
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Cadence Renewals",
        embeds: [
          {
            title: subject,
            description: text,
            color: 0x18181b,
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Discord webhook returned ${res.status}`);
    return;
  }

  if (channel.type === "webhook") {
    const webhookUrl = secrets.webhookUrl?.trim();
    if (!webhookUrl || !isValidHttpUrl(webhookUrl)) throw new Error("Valid webhook URL is required");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (secrets.authHeader?.trim()) {
      headers.Authorization = secrets.authHeader.trim();
    }
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        event: "renewal_reminder",
        subject,
        message: text,
        subscription: subscription
          ? {
              id: subscription.id,
              name: subscription.name,
              price: subscription.price,
              currency: subscription.currency,
              nextRenewalDate: subscription.nextRenewalDate,
              formattedPrice: formatMoney(subscription.price, subscription.currency),
            }
          : null,
        sentAt: new Date().toISOString(),
      }),
    });
    if (!res.ok) throw new Error(`Webhook returned ${res.status}`);
    return;
  }

  if (channel.type === "email") {
    const email = resolveEmail({
      accountEmail,
      custom: config.mode === "custom",
      ownKey: secrets.apiKey,
      fromEmail: config.fromEmail,
      toEmail: config.toEmail,
      serverKey: env.RESEND_API_KEY,
      serverFrom: env.EMAIL_FROM,
    });
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${email.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: email.from,
        to: [email.to],
        subject,
        text,
        html: renderEmail({
          subject,
          message: text,
          renewal: subscription && {
            name: subscription.name,
            price: formatMoney(subscription.price, subscription.currency),
            date: subscription.nextRenewalDate,
            paymentMethod: subscription.paymentMethod,
          },
        }),
      }),
    });
    if (!res.ok) throw new Error(`Resend API returned ${res.status}`);
    return;
  }

  if (channel.type === "push") {
    try {
      await sendWebPush(env, secrets, subject, text);
    } catch (err) {
      // Retrying cannot help, so stop sending to it.
      if (err instanceof PushExpiredError) {
        await env.DB.prepare(`UPDATE notification_channels SET enabled = 0, last_error = ? WHERE id = ?`)
          .bind(err.message, channel.id)
          .run();
      }
      throw err;
    }
    return;
  }

  throw new Error(`Unsupported channel type: ${channel.type}`);
}

export async function handleUpdateSettings(request: Request, env: Env, user: UserRow): Promise<Response> {
  const body = await readJsonBody<{
    baseCurrency?: string;
    monthlyBudget?: number | null;
    timezone?: string;
    reminderHour?: number;
    reminderMinute?: number;
    regenerateIcsToken?: boolean;
    upiId?: string | null;
  }>(request);
  if (!body) return apiError(400, "Invalid JSON body", "bad_request", request, env);

  const baseCurrency =
    typeof body.baseCurrency === "string" && /^[A-Za-z]{3}$/.test(body.baseCurrency.trim())
      ? body.baseCurrency.trim().toUpperCase()
      : user.base_currency;

  let monthlyBudget = user.monthly_budget;
  if (body.monthlyBudget === null) monthlyBudget = null;
  else if (typeof body.monthlyBudget === "number" && Number.isFinite(body.monthlyBudget) && body.monthlyBudget >= 0) {
    monthlyBudget = Math.round(body.monthlyBudget * 100) / 100;
  }

  let timezone = user.timezone;
  if (typeof body.timezone === "string" && body.timezone.trim()) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: body.timezone.trim() });
      timezone = body.timezone.trim();
    } catch {
      return apiError(400, "Invalid timezone identifier", "validation", request, env);
    }
  }

  const reminderHour =
    typeof body.reminderHour === "number" && Number.isFinite(body.reminderHour)
      ? Math.max(0, Math.min(23, Math.floor(body.reminderHour)))
      : user.reminder_hour;

  const reminderMinute =
    typeof body.reminderMinute === "number" && Number.isFinite(body.reminderMinute)
      ? Math.max(0, Math.min(59, Math.floor(body.reminderMinute)))
      : user.reminder_minute;

  let upiId = user.upi_id;
  if (body.upiId !== undefined) {
    const value = typeof body.upiId === "string" ? body.upiId.trim() : "";
    if (value && !/^[A-Za-z0-9._-]{2,100}@[A-Za-z][A-Za-z0-9.-]{1,63}$/.test(value)) {
      return apiError(400, "That UPI ID doesn't look right, for example name@bank", "validation", request, env);
    }
    upiId = value || null;
  }

  const icsToken = body.regenerateIcsToken ? randomToken(24) : user.ics_token;
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `UPDATE users SET base_currency = ?, monthly_budget = ?, timezone = ?, reminder_hour = ?, reminder_minute = ?, ics_token = ?, upi_id = ?, updated_at = ?
     WHERE id = ?`,
  )
    .bind(baseCurrency, monthlyBudget, timezone, reminderHour, reminderMinute, icsToken, upiId, nowIso, user.id)
    .run();

  const updated = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(user.id).first<UserRow>();
  return json({ user: updated ? mapUser(updated) : mapUser(user) }, {}, request, env);
}

export async function handleListChannels(request: Request, env: Env, user: UserRow): Promise<Response> {
  const result = await env.DB.prepare(
    `SELECT * FROM notification_channels WHERE user_id = ? ORDER BY created_at DESC`,
  )
    .bind(user.id)
    .all<NotificationChannelRow>();
  return json({ channels: (result.results ?? []).map(safeChannel) }, {}, request, env);
}

export async function handleCreateChannel(request: Request, env: Env, user: UserRow): Promise<Response> {
  const body = await readJsonBody<{
    type?: string;
    label?: string;
    enabled?: boolean;
    config?: Record<string, string>;
    secrets?: Record<string, string>;
  }>(request);
  if (!body || !body.type || !VALID_TYPES.has(body.type as NotificationChannelType)) {
    return apiError(400, "Valid notification channel type is required", "validation", request, env);
  }

  const type = body.type as NotificationChannelType;
  const label = typeof body.label === "string" && body.label.trim() ? body.label.trim().slice(0, 80) : type.toUpperCase();
  // Built-in email takes no settings: it always goes to the account address.
  const builtInEmail = type === "email" && body.config?.mode !== "custom";
  const config = !builtInEmail && body.config && typeof body.config === "object" ? { ...body.config } : {};
  const secrets = !builtInEmail && body.secrets && typeof body.secrets === "object" ? body.secrets : {};
  if (type === "email" && !builtInEmail && !secrets.apiKey?.trim()) {
    return apiError(400, "Add your Resend API key", "validation", request, env);
  }

  if (type === "push") {
    const { endpoint, p256dh, auth } = secrets;
    if (!endpoint?.startsWith("https://") || !p256dh || !auth) {
      return apiError(400, "This browser's subscription is incomplete", "validation", request, env);
    }
    // Lets a browser find its own channel, and stops it being added twice.
    const endpointHash = await sha256Base64Url(endpoint);
    config.endpointHash = endpointHash;
    await env.DB.prepare(`DELETE FROM notification_channels WHERE user_id = ? AND type = 'push' AND config_json LIKE ?`)
      .bind(user.id, `%${endpointHash}%`)
      .run();
  }

  const secretEnc = await encryptSecretJson(secrets, env.ENCRYPTION_KEY);
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO notification_channels (id, user_id, type, label, enabled, config_json, secret_enc, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, user.id, type, label, body.enabled === false ? 0 : 1, JSON.stringify(config), secretEnc, nowIso, nowIso)
    .run();

  const row = await env.DB.prepare(`SELECT * FROM notification_channels WHERE id = ? AND user_id = ?`)
    .bind(id, user.id)
    .first<NotificationChannelRow>();
  return json({ channel: row ? safeChannel(row) : null }, { status: 201 }, request, env);
}

export async function handleToggleChannel(
  request: Request,
  env: Env,
  user: UserRow,
  channelId: string,
): Promise<Response> {
  const body = await readJsonBody<{ enabled?: boolean }>(request);
  const enabled = body?.enabled ? 1 : 0;
  const result = await env.DB.prepare(
    `UPDATE notification_channels SET enabled = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
  )
    .bind(enabled, new Date().toISOString(), channelId, user.id)
    .run();
  if (!result.meta.changes) return apiError(404, "Channel not found", "not_found", request, env);
  return json({ ok: true, enabled: enabled === 1 }, {}, request, env);
}

export async function handleDeleteChannel(
  request: Request,
  env: Env,
  user: UserRow,
  channelId: string,
): Promise<Response> {
  const result = await env.DB.prepare(`DELETE FROM notification_channels WHERE id = ? AND user_id = ?`)
    .bind(channelId, user.id)
    .run();
  if (!result.meta.changes) return apiError(404, "Channel not found", "not_found", request, env);
  return json({ ok: true }, {}, request, env);
}

export async function handleTestChannel(
  request: Request,
  env: Env,
  user: UserRow,
  channelId: string,
): Promise<Response> {
  const row = await env.DB.prepare(`SELECT * FROM notification_channels WHERE id = ? AND user_id = ?`)
    .bind(channelId, user.id)
    .first<NotificationChannelRow>();
  if (!row) return apiError(404, "Channel not found", "not_found", request, env);

  const secrets = await decryptSecretJson(row.secret_enc, env.ENCRYPTION_KEY);
  const nowIso = new Date().toISOString();
  try {
    await sendChannelMessage(
      env,
      user.email,
      row,
      secrets,
      "Flipdue test reminder",
      `Notifications are working for ${user.email} (${user.timezone}).`,
    );
    await env.DB.prepare(
      `UPDATE notification_channels SET last_tested_at = ?, last_error = NULL, updated_at = ? WHERE id = ?`,
    )
      .bind(nowIso, nowIso, row.id)
      .run();
    return json({ ok: true }, {}, request, env);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send test notification";
    await env.DB.prepare(
      `UPDATE notification_channels SET last_tested_at = ?, last_error = ?, updated_at = ? WHERE id = ?`,
    )
      .bind(nowIso, message, nowIso, row.id)
      .run();
    return apiError(502, message, "send_failed", request, env);
  }
}
