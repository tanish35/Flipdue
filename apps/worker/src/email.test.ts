import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveEmail } from "./email.ts";

test("email goes to the account address with the server key", () => {
  assert.deepEqual(resolveEmail({ accountEmail: "me@example.com", serverKey: "server" }), {
    apiKey: "server",
    from: "Flipdue <reminders@mail.flipdue.xyz>",
    to: "me@example.com",
  });
});

test("a missing server key is an error", () => {
  assert.throws(() => resolveEmail({ accountEmail: "me@example.com" }), /not set up/);
});
