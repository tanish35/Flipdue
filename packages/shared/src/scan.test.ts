import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findSubscriptions, findTracked, idleDays, type ScanService } from "./scan.ts";

const service = (slug: string, name: string, ...plans: Array<[number, "monthly" | "yearly"]>): ScanService => ({
  slug,
  name,
  plans: plans.map(([amount, cycle]) => ({ amount, cycle, currency: "INR" })),
});

const services = [
  service("netflix", "Netflix", [199, "monthly"], [649, "monthly"]),
  service("spotify", "Spotify", [139, "monthly"]),
  service("max", "Max", [499, "monthly"]),
  service("youtube-premium", "YouTube Premium", [149, "monthly"], [1490, "yearly"]),
];
const scan = (text: string) => findSubscriptions(text.split("\n"), services, "2026-12-29", "INR");

describe("reading subscriptions from a screenshot", () => {
  it("takes the amount, cycle and next date that follow each name", () => {
    const found = scan(`AutoPay
Netflix
₹649.00 / month
Next payment on 12 Jan 2027
Spotify India
Rs. 139 monthly
Due 03/01/2027`);
    assert.deepEqual(
      found.map((f) => [f.slug, f.amount, f.cycle, f.nextRenewalDate, f.confident]),
      [
        ["netflix", 649, "monthly", "2027-01-12", true],
        ["spotify", 139, "monthly", "2027-01-03", true],
      ],
    );
  });

  it("recovers an amount whose rupee sign was read as a digit", () => {
    const [netflix] = scan(`Netflix\n7649\nActive`);
    assert.equal(netflix!.amount, 649);
    assert.equal(netflix!.confident, true);
  });

  it("uses the currency seen elsewhere on the screen for a misread sign", () => {
    const [, netflix] = findSubscriptions(["Spotify", "₹139", "Netflix", "7649"], services, "2026-12-29", "USD");
    assert.deepEqual([netflix!.amount, netflix!.currency], [649, "INR"]);
  });

  it("tolerates one misread letter and rolls a past date forward", () => {
    const [found] = scan(`NetfIix\n₹199\n5 Dec`);
    assert.equal(found!.slug, "netflix");
    assert.equal(found!.nextRenewalDate, "2027-01-05");
  });

  it("asks rather than guesses when there is no amount", () => {
    const [found] = scan(`Spotify\nActive`);
    assert.equal(found!.confident, false);
    assert.equal(found!.amount, 139);
    assert.equal(found!.priceGuessed, true);
    assert.equal(found!.nextRenewalDate, null);
  });

  it("uses the yearly plan when the price says so", () => {
    const [found] = scan(`YouTube\n₹1,490`);
    assert.equal(found!.slug, "youtube-premium");
    assert.equal(found!.cycle, "yearly");
  });

  it("skips cancelled mandates and words that only look like services", () => {
    assert.deepEqual(scan(`Netflix\n₹649\nCancelled\nMax amount ₹5,000`), []);
  });
});

describe("matching what is already in the list", () => {
  it("counts a plan name as the same service", () => {
    const mine = [{ name: "Netflix Standard", iconKey: "custom" }];
    assert.equal(findTracked({ name: "Netflix", iconKey: "netflix" }, mine), mine[0]);
    assert.equal(findTracked({ name: "Spotify", iconKey: "spotify" }, mine), null);
  });
});

describe("apps that are not being opened", () => {
  const day = 86_400_000;
  const now = 1000 * day;
  const netflix = (installed: number, used: number) => [
    { name: "com.netflix.mediaclient", installedAt: now - installed * day, lastUsed: used ? now - used * day : 0 },
  ];

  it("counts days since the last opening", () => {
    assert.equal(idleDays("netflix", netflix(200, 40), now), 40);
    assert.equal(idleDays("netflix", netflix(200, 0), now), 60);
  });

  it("does not hold a fresh install against the user", () => {
    assert.equal(idleDays("netflix", netflix(3, 0), now), 3);
    assert.equal(idleDays("spotify", netflix(200, 40), now), null);
  });
});
