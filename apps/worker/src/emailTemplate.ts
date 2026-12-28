/** HTML for reminder emails, styled like flipdue.xyz. Tables and inline styles so mail apps keep the layout. */
const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif";

function longDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

export function renderEmail(input: {
  subject: string;
  message: string;
  renewal?: { name: string; price: string; date: string; paymentMethod: string };
  heading?: string;
  cta?: { label: string; url: string };
  qr?: { url: string; caption: string };
  /** Set for household members, who have no account to change settings in. */
  unsubscribeUrl?: string;
}): string {
  const { renewal } = input;
  // The plain-text message carries an ISO date; spell it out in the designed version.
  const message = renewal ? input.message.replace(renewal.date, longDate(renewal.date)) : input.message;
  const heading = input.heading ?? (renewal ? `${renewal.name} is about to renew` : input.subject);
  const cta = input.cta ?? { label: "Open Flipdue", url: "https://flipdue.xyz" };
  const footer = input.unsubscribeUrl
    ? `<a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#A1A1AA;">Unsubscribe</a>`
    : "Turn these emails off in Flipdue under Settings, Reminders.";

  const card = renewal
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;border:1px solid #ECECEE;border-radius:18px;background:#F7F7F6;">
<tr><td style="padding:20px 22px;">
<div style="font-size:13px;color:#6B7280;">${escapeHtml(renewal.name)}</div>
<div style="font-size:34px;line-height:42px;font-weight:800;letter-spacing:-1px;color:#0E0E10;">${escapeHtml(renewal.price)}</div>
<div style="margin-top:10px;"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#ECFDF5;color:#1B7F5F;font-size:13px;font-weight:700;">${escapeHtml(longDate(renewal.date))}</span></div>
${renewal.paymentMethod ? `<div style="margin-top:12px;font-size:13px;color:#6B7280;">Paid with ${escapeHtml(renewal.paymentMethod)}</div>` : ""}
</td></tr></table>`
    : "";

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#F3F3F4;font-family:${FONT};">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(message)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F3F4;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
<tr><td style="padding:0 4px 18px;">
<img src="https://flipdue.xyz/apple-touch-icon.png" width="32" height="32" alt="" style="vertical-align:middle;border-radius:8px;">
<span style="vertical-align:middle;margin-left:10px;font-size:18px;font-weight:800;color:#0E0E10;">Flipdue</span>
</td></tr>
<tr><td style="background:#FFFFFF;border:1px solid #ECECEE;border-radius:24px;padding:30px 28px;">
<div style="font-size:24px;line-height:30px;font-weight:800;letter-spacing:-0.5px;color:#0E0E10;">${escapeHtml(heading)}</div>
<div style="margin-top:10px;font-size:15px;line-height:23px;color:#6B7280;">${escapeHtml(message)}</div>
${card}
${input.qr ? `<div style="margin-top:20px;text-align:center;"><img src="${escapeHtml(input.qr.url)}" width="200" height="200" alt="UPI QR code"><div style="margin-top:6px;font-size:13px;color:#6B7280;">${escapeHtml(input.qr.caption)}</div></div>` : ""}
<div style="margin-top:26px;"><a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:13px 24px;border-radius:999px;background:#111113;color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;">${escapeHtml(cta.label)}</a></div>
</td></tr>
<tr><td style="padding:18px 4px 0;font-size:12px;line-height:18px;color:#A1A1AA;">Every renewal, before it hits.<br>${footer}</td></tr>
</table></td></tr></table></body></html>`;
}
