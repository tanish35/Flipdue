import { formatMoney, percentFor, type Subscription, type SubscriptionShare } from "@cadence/shared";
import { randomToken, sha256Base64Url } from "./crypto.ts";
import { resolveEmail } from "./email.ts";
import { renderEmail } from "./emailTemplate.ts";
import { emailHash } from "./members.ts";
import type { Env, MemberRow, UserRow } from "./types.ts";

const CONFIRM_TTL_SECONDS = 7 * 86_400;
const DAILY_CONFIRMS_PER_USER = 5;

async function sendMemberEmail(
  env: Env,
  to: string,
  subject: string,
  text: string,
  options: Omit<Parameters<typeof renderEmail>[0], "subject" | "message">,
  unsubscribeUrl: string,
): Promise<void> {
  // Always the server's key and sender: resolveEmail only mails the address it is given.
  const email = resolveEmail({ accountEmail: to, serverKey: env.RESEND_API_KEY, serverFrom: env.EMAIL_FROM });
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${email.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: email.from,
      to: [email.to],
      subject,
      text: `${text}\n\nUnsubscribe: ${unsubscribeUrl}`,
      html: renderEmail({ subject, message: text, unsubscribeUrl, ...options }),
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }),
  });
  if (!res.ok) throw new Error(`Resend API returned ${res.status}`);
}

const unsubscribeLink = (env: Env, member: MemberRow) =>
  `${env.APP_ORIGIN}/api/members/unsubscribe?token=${member.unsubscribe_token}`;

/** Returns why the confirmation couldn't be sent, or null on success. */
export async function sendConfirmation(env: Env, user: UserRow, member: MemberRow, now = new Date()): Promise<string | null> {
  if (!member.email) return "Add an email address first";
  if (!env.RESEND_API_KEY?.trim()) return "Email is not set up on this server";

  const hash = await emailHash(member.email);
  const suppressed = await env.DB.prepare(`SELECT 1 AS hit FROM email_suppressions WHERE email_hash = ?`).bind(hash).first();
  if (suppressed) {
    await env.DB.prepare(`UPDATE members SET email_status = 'unsubscribed' WHERE id = ?`).bind(member.id).run();
    return "This address has unsubscribed from Flipdue emails";
  }

  const nowSec = Math.floor(now.getTime() / 1000);
  const since = nowSec - 86_400;
  await env.DB.prepare(`DELETE FROM member_confirm_sends WHERE sent_at < ?`).bind(since).run();
  const counts = await env.DB.prepare(
    `SELECT COALESCE(SUM(user_id = ?), 0) AS by_user, COALESCE(SUM(email_hash = ?), 0) AS by_address
     FROM member_confirm_sends`,
  )
    .bind(user.id, hash)
    .first<{ by_user: number; by_address: number }>();
  if ((counts?.by_address ?? 0) >= 1) return "A confirmation was already sent to this address today";
  if ((counts?.by_user ?? 0) >= DAILY_CONFIRMS_PER_USER) return "You've reached today's limit for confirmation emails";

  const token = randomToken(24);
  await env.DB.prepare(`UPDATE members SET confirm_token_hash = ?, confirm_expires_at = ? WHERE id = ?`)
    .bind(await sha256Base64Url(token), nowSec + CONFIRM_TTL_SECONDS, member.id)
    .run();

  try {
    const url = `${env.APP_ORIGIN}/api/members/confirm?token=${token}`;
    await sendMemberEmail(
      env,
      member.email,
      `Confirm renewal reminders from ${user.name}`,
      `${user.name} added you to their household on Flipdue. Confirm to get reminders before the subscriptions you share renew. If you weren't expecting this, ignore it and you won't hear from us again. Confirm here: ${url}`,
      { heading: "Confirm your reminders", cta: { label: "Confirm reminders", url } },
      unsubscribeLink(env, member),
    );
  } catch (err) {
    return err instanceof Error ? err.message : "Could not send the confirmation email";
  }

  await env.DB.prepare(`INSERT INTO member_confirm_sends (user_id, email_hash, sent_at) VALUES (?, ?, ?)`)
    .bind(user.id, hash, nowSec)
    .run();
  return null;
}

/** Emails confirmed members about the subscriptions they pay towards. */
export async function sendMemberReminders(
  env: Env,
  user: UserRow,
  due: Array<{ sub: Subscription; shares: SubscriptionShare[]; daysUntil: number }>,
  now: Date,
): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  if (due.length === 0 || !env.RESEND_API_KEY?.trim()) return result;

  const members = await env.DB.prepare(`SELECT * FROM members WHERE user_id = ? AND email_status = 'confirmed'`)
    .bind(user.id)
    .all<MemberRow>();

  for (const member of members.results ?? []) {
    for (const { sub, shares, daysUntil } of due) {
      const percent = percentFor(shares, member.id);
      if (!percent || !member.email) continue;

      const logged = await env.DB.prepare(
        `SELECT id FROM member_notification_logs
         WHERE member_id = ? AND subscription_id = ? AND renewal_date = ? AND days_before = ?`,
      )
        .bind(member.id, sub.id, sub.nextRenewalDate, daysUntil)
        .first();
      if (logged) continue;

      const when = daysUntil === 0 ? "today" : daysUntil === 1 ? "tomorrow" : `in ${daysUntil} days`;
      const share = formatMoney((sub.price * percent) / 100, sub.currency);
      let errorText: string | null = null;
      try {
        await sendMemberEmail(
          env,
          member.email,
          `Renewal Reminder: ${sub.name} (${when})`,
          `${sub.name} renews ${when} on ${sub.nextRenewalDate} for ${formatMoney(sub.price, sub.currency)}. Your share is ${share} (${percent}%). You're getting this because ${user.name} added you on Flipdue.`,
          {
            renewal: { name: sub.name, price: formatMoney(sub.price, sub.currency), date: sub.nextRenewalDate, paymentMethod: "" },
          },
          unsubscribeLink(env, member),
        );
        result.sent += 1;
      } catch (err) {
        errorText = err instanceof Error ? err.message : "send error";
        result.failed += 1;
      }

      await env.DB.prepare(
        `INSERT INTO member_notification_logs (id, member_id, subscription_id, renewal_date, days_before, status, error_text, sent_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(crypto.randomUUID(), member.id, sub.id, sub.nextRenewalDate, daysUntil, errorText ? "failed" : "sent", errorText, now.toISOString())
        .run();
    }
  }
  return result;
}

/** A plain page. Links only show a button, so mail scanners that open them change nothing. */
function page(title: string, body: string, button?: string, status = 200): Response {
  const form = button
    ? `<form method="post"><button style="margin-top:20px;padding:13px 24px;border:0;border-radius:999px;background:#111113;color:#fff;font-weight:700;cursor:pointer">${button}</button></form>`
    : "";
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · Flipdue</title></head>
<body style="font-family:system-ui,sans-serif;background:#F3F3F4;color:#0E0E10;margin:0;padding:48px 16px">
<div style="max-width:420px;margin:0 auto;background:#fff;border-radius:24px;padding:30px"><h1 style="margin:0 0 10px;font-size:22px">${title}</h1><p style="margin:0;color:#6B7280;line-height:1.5">${body}</p>${form}</div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } },
  );
}

export async function handleConfirmPage(request: Request, env: Env, now = new Date()): Promise<Response> {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const member = token
    ? await env.DB.prepare(
        `SELECT * FROM members WHERE confirm_token_hash = ? AND confirm_expires_at > ? AND email_status = 'pending'`,
      )
        .bind(await sha256Base64Url(token), Math.floor(now.getTime() / 1000))
        .first<MemberRow>()
    : null;
  if (!member) return page("Link expired", "This link has expired or was already used.", undefined, 404);
  if (request.method !== "POST") {
    return page("Confirm reminders", "Get an email before the subscriptions you share renew.", "Confirm reminders");
  }
  await env.DB.prepare(
    `UPDATE members SET email_status = 'confirmed', confirm_token_hash = NULL, confirm_expires_at = NULL WHERE id = ?`,
  )
    .bind(member.id)
    .run();
  return page("You're set", "We'll email you before your shared subscriptions renew.");
}

export async function handleUnsubscribePage(request: Request, env: Env): Promise<Response> {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const member = token
    ? await env.DB.prepare(`SELECT * FROM members WHERE unsubscribe_token = ?`).bind(token).first<MemberRow>()
    : null;
  if (!member?.email) return page("Link not found", "This unsubscribe link is no longer valid.", undefined, 404);
  if (request.method !== "POST") {
    return page("Unsubscribe", "Stop all Flipdue emails to this address.", "Unsubscribe");
  }
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO email_suppressions (email_hash, created_at) VALUES (?, ?)`).bind(
      await emailHash(member.email),
      new Date().toISOString(),
    ),
    env.DB.prepare(`UPDATE members SET email_status = 'unsubscribed', confirm_token_hash = NULL WHERE email = ?`).bind(
      member.email,
    ),
  ]);
  return page("Unsubscribed", "You won't get any more Flipdue emails at this address.");
}
