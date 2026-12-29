import { formatMoney, parseDate, stepRenewalDate } from "@cadence/shared";
import { listSubscriptions } from "./subscriptions.ts";
import type { Env, UserRow } from "./types.ts";

function escapeIcs(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function compactDate(dateStr: string): string {
  return dateStr.replace(/-/g, "");
}

export async function handleIcsFeed(
  _request: Request,
  env: Env,
  token: string,
  subId?: string,
): Promise<Response> {
  const user = await env.DB.prepare(`SELECT * FROM users WHERE ics_token = ?`).bind(token).first<UserRow>();
  if (!user) {
    return new Response("Calendar feed not found", { status: 404 });
  }

  let subs = await listSubscriptions(env, user.id);
  subs = subs.filter((s) => s.status === "active" || s.status === "trial");
  if (subId) {
    subs = subs.filter((s) => s.id === subId);
    if (subs.length === 0) return new Response("Subscription not found", { status: 404 });
  }

  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Flipdue//Renewal Tracker//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcs(subId ? `${subs[0]?.name ?? "Renewal"} — Flipdue` : "Flipdue Renewals")}`,
    `X-WR-TIMEZONE:${escapeIcs(user.timezone)}`,
  ];

  // Emit next 12 occurrences for each subscription
  for (const sub of subs) {
    let cursor = sub.nextRenewalDate;
    const anchor = sub.anchorDay ?? parseDate(sub.nextRenewalDate).day;
    const maxCount = sub.billingCycle === "yearly" ? 3 : 12;
    for (let i = 0; i < maxCount; i += 1) {
      const nextDay = stepRenewalDate(cursor, sub.billingCycle, 1, sub.intervalDays, anchor);
      const endDateObj = new Date(
        Date.UTC(parseDate(cursor).year, parseDate(cursor).month - 1, parseDate(cursor).day + 1),
      );
      const dtEnd = endDateObj.toISOString().slice(0, 10);
      const priceLabel = formatMoney(sub.price, sub.currency);
      const description = [
        `Price: ${priceLabel} (${sub.billingCycle})`,
        `Category: ${sub.category}`,
        `Payment: ${sub.paymentMethod}`,
        sub.notes ? `Notes: ${sub.notes}` : "",
        sub.url ? `URL: ${sub.url}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      lines.push(
        "BEGIN:VEVENT",
        `UID:${sub.id}-${cursor}@cadence-renewals`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${compactDate(cursor)}`,
        `DTEND;VALUE=DATE:${compactDate(dtEnd)}`,
        `SUMMARY:${escapeIcs(`${sub.name} (${priceLabel})`)}`,
        `DESCRIPTION:${escapeIcs(description)}`,
        sub.reminderDaysBefore > 0 ? "BEGIN:VALARM" : "",
        sub.reminderDaysBefore > 0 ? `TRIGGER:-P${sub.reminderDaysBefore}D` : "",
        sub.reminderDaysBefore > 0 ? "ACTION:DISPLAY" : "",
        sub.reminderDaysBefore > 0 ? `DESCRIPTION:${escapeIcs(`${sub.name} renews in ${sub.reminderDaysBefore}d`)}` : "",
        sub.reminderDaysBefore > 0 ? "END:VALARM" : "",
        "END:VEVENT",
      );
      cursor = nextDay;
    }

    // Emit a dedicated cancellation reminder event if a cancel-by date is set
    if (sub.cancellationDate) {
      const cDate = parseDate(sub.cancellationDate);
      const cEnd = new Date(Date.UTC(cDate.year, cDate.month - 1, cDate.day + 1)).toISOString().slice(0, 10);
      const priceLabel = formatMoney(sub.price, sub.currency);
      const cancelDesc = [
        `Cancel before renewal on ${sub.nextRenewalDate} (${priceLabel}).`,
        sub.url ? `Manage: ${sub.url}` : "",
        sub.notes ? `Notes: ${sub.notes}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      lines.push(
        "BEGIN:VEVENT",
        `UID:${sub.id}-cancel-${sub.cancellationDate}@cadence-renewals`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${compactDate(sub.cancellationDate)}`,
        `DTEND;VALUE=DATE:${compactDate(cEnd)}`,
        `SUMMARY:${escapeIcs(`Cancel ${sub.name}`)}`,
        `DESCRIPTION:${escapeIcs(cancelDesc)}`,
        "BEGIN:VALARM",
        // 9 AM, that many days ahead; an all-day event starts at midnight.
        `TRIGGER:${sub.cancellationDaysBefore > 0 ? `-PT${sub.cancellationDaysBefore * 24 - 9}H` : "PT9H"}`,
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeIcs(`Cancel ${sub.name} to avoid ${priceLabel} renewal`)}`,
        "END:VALARM",
        "END:VEVENT",
      );
    }
  }

  lines.push("END:VCALENDAR");
  const body = lines.filter(Boolean).join("\r\n") + "\r\n";

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="flipdue-renewals.ics"`,
      "Cache-Control": "private, max-age=900",
    },
  });
}
