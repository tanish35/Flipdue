const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const BUTTON = "display:inline-block;margin-top:20px;padding:13px 24px;border:0;border-radius:999px;font-size:14px;font-weight:700;cursor:pointer;text-decoration:none";

/**
 * A plain page for links opened from email. Links only show a button, so mail
 * scanners that open them change nothing.
 */
export function page(
  title: string,
  body: string,
  button?: string,
  status = 200,
  payment?: { image: string; caption: string; link: { label: string; url: string } },
): Response {
  const form = button
    ? `<form method="post"><button style="${BUTTON};background:#111113;color:#fff">${escapeHtml(button)}</button></form>`
    : "";
  const pay = payment
    ? `<img src="${escapeHtml(payment.image)}" alt="UPI QR code" width="240" height="240" style="display:block;margin:18px auto 0">
<p style="text-align:center;margin:6px 0 0;color:#6B7280;font-size:13px">${escapeHtml(payment.caption)}</p>
<a href="${escapeHtml(payment.link.url)}" style="${BUTTON};background:#ECFDF5;color:#1B7F5F">${escapeHtml(payment.link.label)}</a>`
    : "";
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)} · Flipdue</title></head>
<body style="font-family:system-ui,sans-serif;background:#F3F3F4;color:#0E0E10;margin:0;padding:48px 16px">
<div style="max-width:420px;margin:0 auto;background:#fff;border-radius:24px;padding:30px"><h1 style="margin:0 0 10px;font-size:22px">${escapeHtml(title)}</h1><p style="margin:0;color:#6B7280;line-height:1.5">${escapeHtml(body)}</p>${pay}${form}</div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } },
  );
}
