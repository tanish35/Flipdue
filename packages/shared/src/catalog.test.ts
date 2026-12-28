import assert from "node:assert/strict";
import test from "node:test";
import { currencyToDefaultRegion, resolvePlanPrice } from "./catalog.ts";

const netflixStandard = [
  { regionCode: "US", currency: "USD", amount: 19.99, priceNote: "", verifiedAt: "2026-12-28" },
  { regionCode: "IN", currency: "INR", amount: 499, priceNote: "", verifiedAt: "2026-12-28" },
  { regionCode: "GB", currency: "GBP", amount: 12.99, priceNote: "", verifiedAt: "2026-12-28" },
  { regionCode: "EU", currency: "EUR", amount: 13.99, priceNote: "", verifiedAt: "2026-12-28" },
];

test("currencyToDefaultRegion maps supported regional currencies", () => {
  assert.equal(currencyToDefaultRegion("INR"), "IN");
  assert.equal(currencyToDefaultRegion("gbp"), "GB");
  assert.equal(currencyToDefaultRegion("EUR"), "EU");
  assert.equal(currencyToDefaultRegion("CAD"), "CA");
  assert.equal(currencyToDefaultRegion("AUD"), "AU");
  assert.equal(currencyToDefaultRegion("JPY"), "US");
});

test("resolvePlanPrice picks exact region first", () => {
  const res = resolvePlanPrice(netflixStandard, "IN", "USD");
  assert.equal(res?.regionCode, "IN");
  assert.equal(res?.amount, 499);
  assert.equal(res?.isRegionalMatch, true);
});

test("resolvePlanPrice falls back to matching currency when region is absent", () => {
  const res = resolvePlanPrice(netflixStandard, null, "GBP");
  assert.equal(res?.regionCode, "GB");
  assert.equal(res?.amount, 12.99);
  assert.equal(res?.isRegionalMatch, true);
});

test("resolvePlanPrice falls back to US USD and flags non-regional match", () => {
  const res = resolvePlanPrice(netflixStandard, "JP", "JPY");
  assert.equal(res?.regionCode, "US");
  assert.equal(res?.currency, "USD");
  assert.equal(res?.amount, 19.99);
  assert.equal(res?.isRegionalMatch, false);
});
