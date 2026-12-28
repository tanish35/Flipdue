import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseClockTime } from "./clock.ts";

describe("parseClockTime", () => {
  it("reads 12 and 24 hour times", () => {
    assert.equal(parseClockTime("8:47 PM"), 20 * 60 + 47);
    assert.equal(parseClockTime("20:47"), 20 * 60 + 47);
    assert.equal(parseClockTime("12:05 am"), 5);
    assert.equal(parseClockTime("12 pm"), 720);
    assert.equal(parseClockTime(" 9.07a.m. "), 547);
  });

  it("rejects anything else", () => {
    for (const bad of ["", "9", "24:00", "13:00 PM", "8:60", "noon", "8:4"]) {
      assert.equal(parseClockTime(bad), null, bad);
    }
  });
});
