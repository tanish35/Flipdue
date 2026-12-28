import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveEmail } from "./email.ts";

const base = { accountEmail: "me@example.com", serverKey: "server" };

test("built-in email goes to the account address with the server key", () => {
  assert.deepEqual(resolveEmail({ ...base, toEmail: "other@example.com", fromEmail: "x@y.com", ownKey: "mine" }), {
    apiKey: "server",
    from: "Flipdue <reminders@mail.flipdue.xyz>",
    to: "me@example.com",
  });
});

test("custom email uses the user's key, sender and recipient", () => {
  assert.deepEqual(
    resolveEmail({ ...base, custom: true, ownKey: "mine", fromEmail: "a@mine.dev", toEmail: "other@example.com" }),
    { apiKey: "mine", from: "a@mine.dev", to: "other@example.com" },
  );
});

test("custom email never falls back to the server key", () => {
  assert.throws(() => resolveEmail({ ...base, custom: true }), /your Resend API key/);
});

test("a missing server key is an error", () => {
  assert.throws(() => resolveEmail({ accountEmail: "me@example.com" }), /not set up/);
});
