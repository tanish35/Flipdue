import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decryptSecretJson, encryptSecretJson, sha256Base64Url } from "./crypto.ts";
import { buildGoogleCalendarEventBody, buildRrule, computeEventSyncHash } from "./google-calendar.ts";
import { parseCookies } from "./http.ts";
import type { Subscription } from "@cadence/shared";

describe("worker crypto & http helpers", () => {
  it("encrypts and decrypts notification secrets with AES-GCM", async () => {
    const key = "super-secret-test-key-12345";
    const enc = await encryptSecretJson({ botToken: "123:abc", webhookUrl: "https://example.com" }, key);
    assert.ok(enc.startsWith("gcm:"));
    const dec = await decryptSecretJson(enc, key);
    assert.equal(dec.botToken, "123:abc");
    assert.equal(dec.webhookUrl, "https://example.com");
    const wrong = await decryptSecretJson(enc, "wrong-key-value-99999");
    assert.deepEqual(wrong, {});
  });

  it("hashes session tokens deterministically", async () => {
    const a = await sha256Base64Url("token-1");
    const b = await sha256Base64Url("token-1");
    const c = await sha256Base64Url("token-2");
    assert.equal(a, b);
    assert.notEqual(a, c);
  });

  it("parses cookie headers safely", () => {
    const parsed = parseCookies("__Host-cadence_session=abc123; theme=light");
    assert.equal(parsed["__Host-cadence_session"], "abc123");
    assert.equal(parsed.theme, "light");
  });
});

describe("google calendar sync helpers", () => {
  it("maps billing cycles to valid RFC 5545 RRULE strings", () => {
    assert.equal(buildRrule("weekly"), "RRULE:FREQ=WEEKLY");
    assert.equal(buildRrule("biweekly"), "RRULE:FREQ=WEEKLY;INTERVAL=2");
    assert.equal(buildRrule("monthly"), "RRULE:FREQ=MONTHLY");
    assert.equal(buildRrule("quarterly"), "RRULE:FREQ=MONTHLY;INTERVAL=3");
    assert.equal(buildRrule("semiannual"), "RRULE:FREQ=MONTHLY;INTERVAL=6");
    assert.equal(buildRrule("yearly"), "RRULE:FREQ=YEARLY");
    assert.equal(buildRrule("custom", 45), "RRULE:FREQ=DAILY;INTERVAL=45");
  });

  it("builds all-day recurring event payloads with popup reminder", async () => {
    const sub: Subscription = {
      id: "sub-1",
      userId: "u1",
      name: "Spotify",
      iconKey: "spotify",
      iconBg: "#1ED760",
      iconUrl: null,
      price: 12.99,
      currency: "USD",
      billingCycle: "monthly",
      intervalDays: null,
      nextRenewalDate: "2026-12-24",
      anchorDay: 24,
      status: "active",
      category: "Entertainment",
      paymentMethod: "Credit Card",
      reminderDaysBefore: 2,
      autoRenew: true,
      notes: "Family plan",
      tags: [],
      url: "https://spotify.com",
      lastPaidDate: null,
      pausedAt: null,
      resumeDate: null,
      canceledAt: null,
      shares: [],
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    };

    const body = buildGoogleCalendarEventBody(sub, "Asia/Kolkata");
    assert.equal(body.summary, "Spotify — $12.99");
    assert.equal(body.start.date, "2026-12-24");
    assert.equal(body.end.date, "2026-12-25");
    assert.deepEqual(body.recurrence, ["RRULE:FREQ=MONTHLY"]);
    assert.deepEqual(body.reminders.overrides, [{ method: "popup", minutes: 2880 }]);

    const h1 = await computeEventSyncHash(sub, "Asia/Kolkata");
    const h2 = await computeEventSyncHash({ ...sub, price: 15.99 }, "Asia/Kolkata");
    assert.notEqual(h1, h2);
  });
});
