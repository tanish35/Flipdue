import { test } from "node:test";
import assert from "node:assert/strict";
import { faviconUrl, logoMatches } from "./logos.ts";

test("faviconUrl points at the domain", () => {
  assert.match(faviconUrl("torbox.app"), /^https:\/\/t3\.gstatic\.com\/faviconV2\?.*url=https:\/\/torbox\.app&size=128$/);
});

test("logoMatches keeps one result per name and skips built-in services", () => {
  const results = [
    { name: "Netflix", domain: "netflix.com" },
    { name: "Debrid Link", domain: "debrid-link.fr" },
    { name: "Zerodha", domain: "zerodha.com" },
    { name: "Zerodha", domain: "12400wilshire.com" },
    { name: "Bad", domain: "bad.com/../x" },
    { name: 4, domain: "four.com" },
  ];
  assert.deepEqual(logoMatches(results, "zero"), [{ name: "Zerodha", domain: "zerodha.com" }]);
});

test("logoMatches offers a typed web address first", () => {
  assert.deepEqual(logoMatches([], "example.co.in"), [{ name: "Example", domain: "example.co.in" }]);
  assert.deepEqual(logoMatches(null, "plain words"), []);
});
