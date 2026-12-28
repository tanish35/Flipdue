import assert from "node:assert/strict";
import { test } from "node:test";
import { renderEmail } from "./emailTemplate.ts";

test("shows the renewal's name, price and date", () => {
  const html = renderEmail({
    subject: "Renewal Reminder: Netflix (tomorrow)",
    message: "Netflix renews tomorrow.",
    renewal: { name: "Netflix", price: "$17.99", date: "2026-12-29", paymentMethod: "Visa" },
  });
  for (const part of ["Netflix", "$17.99", "Tue, 29 Dec 2026", "Visa"]) assert.ok(html.includes(part), part);
});

test("escapes text that users typed", () => {
  const html = renderEmail({
    subject: "<b>s</b>",
    message: "a & b",
    renewal: { name: '<img src=x onerror="1">', price: "$1", date: "2026-12-29", paymentMethod: "<script>" },
  });
  assert.ok(!html.includes("<img src=x") && !html.includes("<script>") && !html.includes("<b>s"));
  assert.ok(html.includes("&lt;img src=x onerror=&quot;1&quot;&gt;"));
});

test("works without a renewal, for test emails", () => {
  assert.ok(renderEmail({ subject: "Flipdue test reminder", message: "It works." }).includes("It works."));
});
