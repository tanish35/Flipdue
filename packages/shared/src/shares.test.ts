import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeShares, percentFor, removeMemberFromShares, splitEqually } from "./shares.ts";

const ids = new Set(["a", "b"]);

describe("household shares", () => {
  it("treats a lone 'you' share as no split", () => {
    assert.deepEqual(normalizeShares([{ memberId: null, percent: 100 }], ids), { shares: [] });
    assert.deepEqual(normalizeShares([], ids), { shares: [] });
  });

  it("accepts a single other owner and a custom split", () => {
    assert.deepEqual(normalizeShares([{ memberId: "a", percent: 100 }], ids), {
      shares: [{ memberId: "a", percent: 100 }],
    });
    const split = [
      { memberId: null, percent: 33.34 },
      { memberId: "a", percent: 33.33 },
      { memberId: "b", percent: 33.33 },
    ];
    assert.deepEqual(normalizeShares(split, ids), { shares: split });
  });

  it("rejects bad totals, duplicates, unknown members and bad percentages", () => {
    const bad = [
      [{ memberId: "a", percent: 99 }],
      [{ memberId: "a", percent: 50 }, { memberId: "a", percent: 50 }],
      [{ memberId: "zzz", percent: 100 }],
      [{ memberId: null, percent: 100 }, { memberId: "a", percent: 0 }],
      [{ memberId: null, percent: 66.666 }, { memberId: "a", percent: 33.334 }],
      "nope",
    ];
    for (const input of bad) assert.ok("error" in normalizeShares(input, ids), JSON.stringify(input));
  });

  it("splits equally with the leftover on the first person", () => {
    assert.deepEqual(
      splitEqually([null, "a", "b"]).map((s) => s.percent),
      [33.34, 33.33, 33.33],
    );
  });

  it("reports each person's percentage", () => {
    assert.equal(percentFor([], null), 100);
    assert.equal(percentFor([], "a"), 0);
    assert.equal(percentFor([{ memberId: "a", percent: 100 }], null), 0);
  });

  it("hands a removed member's share back to you", () => {
    assert.deepEqual(removeMemberFromShares([{ memberId: "a", percent: 100 }], "a"), []);
    assert.deepEqual(
      removeMemberFromShares(
        [
          { memberId: null, percent: 20 },
          { memberId: "a", percent: 30 },
          { memberId: "b", percent: 50 },
        ],
        "a",
      ),
      [
        { memberId: null, percent: 50 },
        { memberId: "b", percent: 50 },
      ],
    );
  });
});
