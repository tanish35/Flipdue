import { test } from "node:test";
import assert from "node:assert/strict";
import { isNewerVersion } from "./version.ts";

test("a higher number in any position is newer", () => {
  assert.equal(isNewerVersion("2.0.1", "2.0.0"), true);
  assert.equal(isNewerVersion("2.1.0", "2.0.9"), true);
  assert.equal(isNewerVersion("2.0.10", "2.0.9"), true);
});

test("the same or an older version is not newer", () => {
  assert.equal(isNewerVersion("2.0.0", "2.0.0"), false);
  assert.equal(isNewerVersion("1.9.9", "2.0.0"), false);
});

test("anything that is not a version is ignored", () => {
  assert.equal(isNewerVersion("", "2.0.0"), false);
  assert.equal(isNewerVersion("latest", "2.0.0"), false);
});
