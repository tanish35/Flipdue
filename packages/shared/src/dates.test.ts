import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  advanceDateToOnOrAfter,
  computeMonthlyForecast,
  computeStats,
  convertCurrency,
  groupOccurrencesByDate,
  monthGridDays,
  occurrencesInRange,
  stepRenewalDate,
} from "./index.ts";
import type { Subscription } from "./types.ts";

function makeSub(overrides: Partial<Subscription>): Subscription {
  return {
    id: overrides.id ?? "s1",
    userId: "u1",
    name: overrides.name ?? "Spotify",
    iconKey: overrides.iconKey ?? "spotify",
    iconBg: "#1ED760",
    iconUrl: null,
    price: overrides.price ?? 12.99,
    currency: overrides.currency ?? "USD",
    billingCycle: overrides.billingCycle ?? "monthly",
    intervalDays: overrides.intervalDays ?? null,
    nextRenewalDate: overrides.nextRenewalDate ?? "2026-12-24",
    anchorDay: overrides.anchorDay ?? null,
    status: overrides.status ?? "active",
    category: overrides.category ?? "Entertainment",
    paymentMethod: overrides.paymentMethod ?? "Credit Card",
    reminderDaysBefore: 2,
    autoRenew: true,
    notes: "",
    tags: [],
    url: null,
    lastPaidDate: overrides.lastPaidDate ?? null,
    pausedAt: overrides.pausedAt ?? null,
    resumeDate: overrides.resumeDate ?? null,
    canceledAt: overrides.canceledAt ?? null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
}

describe("dates & billing math", () => {
  it("clamps month-end anchor days cleanly across February", () => {
    const feb = stepRenewalDate("2026-01-31", "monthly", 1, null, 31);
    assert.equal(feb, "2026-02-28");
    const mar = stepRenewalDate(feb, "monthly", 1, null, 31);
    assert.equal(mar, "2026-03-31");
  });

  it("advances overdue dates onto or after today", () => {
    assert.equal(advanceDateToOnOrAfter("2026-09-15", "2026-12-20", "monthly", null, 15), "2027-01-15");
    assert.equal(advanceDateToOnOrAfter("2026-12-24", "2026-12-23", "monthly", null, 24), "2026-12-24");
  });

  it("builds a Monday-first December 2026 grid matching the design video", () => {
    const cells = monthGridDays(2026, 12);
    assert.equal(cells[0]?.date, "2026-11-30");
    assert.equal(cells[0]?.inMonth, false);
    assert.equal(cells[1]?.date, "2026-12-01");
    assert.equal(cells[1]?.inMonth, true);
    assert.equal(cells.at(-1)?.date, "2027-01-03");
    assert.equal(cells.length, 35);
  });

  it("calculates exact remaining this month matching the video sample ($58.97)", () => {
    const subs = [
      makeSub({ id: "notion", name: "Notion", price: 10, nextRenewalDate: "2026-12-02" }),
      makeSub({ id: "g1", name: "Google One", price: 2.99, nextRenewalDate: "2026-12-06" }),
      makeSub({ id: "spotify", name: "Spotify", price: 12.99, nextRenewalDate: "2026-12-24" }),
      makeSub({ id: "figma", name: "Figma", price: 16.0, nextRenewalDate: "2026-12-24" }),
      makeSub({ id: "netflix", name: "Netflix", price: 17.99, nextRenewalDate: "2026-12-24" }),
      makeSub({ id: "dropbox", name: "Dropbox", price: 11.99, nextRenewalDate: "2026-12-28" }),
    ];
    const occs = occurrencesInRange(subs, "2026-12-01", "2026-12-31", "2026-12-23", "USD");
    const groups = groupOccurrencesByDate(occs);
    assert.equal(groups.find((g) => g.date === "2026-12-02")?.allPaid, true);
    assert.equal(groups.find((g) => g.date === "2026-12-24")?.total.toFixed(2), "46.98");

    const stats = computeStats(subs, 2026, 12, "2026-12-23", "USD", 100);
    assert.equal(stats.remainingThisMonth.toFixed(2), "58.97");
    assert.equal(stats.spentThisMonth.toFixed(2), "12.99");
  });

  it("converts currencies using provided rate table", () => {
    const rates = { base: "USD", rates: { USD: 1, INR: 80, EUR: 0.8 }, updatedAt: "2026-12-28" };
    assert.equal(convertCurrency(10, "USD", "INR", rates), 800);
    assert.equal(convertCurrency(800, "INR", "EUR", rates), 8);
  });

  it("projects monthly cashflow spikes including yearly renewals", () => {
    const subs = [
      makeSub({ id: "m1", price: 10, billingCycle: "monthly", nextRenewalDate: "2026-12-15" }),
      makeSub({ id: "y1", price: 120, billingCycle: "yearly", nextRenewalDate: "2027-02-10" }),
    ];
    const forecast = computeMonthlyForecast(subs, 2026, 12, 4, "2026-12-23", "USD");
    assert.equal(forecast.length, 4);
    assert.equal(forecast[0]?.total, 10);
    assert.equal(forecast[1]?.total, 10);
    assert.equal(forecast[2]?.total, 130); // Feb spike!
    assert.equal(forecast[2]?.label, "Feb");
  });
});

describe("free trials", () => {
  it("shows no charge before the trial ends", () => {
    const trial = makeSub({ status: "trial", nextRenewalDate: "2027-03-15" });
    const dates = occurrencesInRange([trial], "2027-01-01", "2027-03-31", "2027-01-01", "USD").map((o) => o.date);
    assert.deepEqual(dates, ["2027-03-15"]);
  });
});

describe("pause & soft-cancel history", () => {
  it("keeps past renewals for canceled subs and hides future ones", () => {
    const canceled = makeSub({
      status: "canceled",
      price: 15,
      nextRenewalDate: "2027-01-05",
      lastPaidDate: "2026-12-05",
      canceledAt: "2026-12-20",
    });
    const occs = occurrencesInRange([canceled], "2026-11-01", "2027-02-28", "2026-12-23", "USD");
    assert.deepEqual(
      occs.map((o) => ({ date: o.date, isPaid: o.isPaid })),
      [
        { date: "2026-11-05", isPaid: true },
        { date: "2026-12-05", isPaid: true },
      ],
    );

    const decStats = computeStats([canceled], 2026, 12, "2026-12-23", "USD", null);
    assert.equal(decStats.spentThisMonth, 15);
    assert.equal(decStats.remainingThisMonth, 0);
    assert.equal(decStats.monthlyNormalized, 0);
    assert.equal(decStats.canceledCount, 1);

    const janStats = computeStats([canceled], 2027, 1, "2026-12-23", "USD", null);
    assert.equal(janStats.totalThisMonth, 0);
  });

  it("keeps past renewals for paused subs, hides future ones, and counts paused savings", () => {
    const paused = makeSub({
      status: "paused",
      price: 20,
      nextRenewalDate: "2027-01-10",
      pausedAt: "2026-12-18",
      resumeDate: "2027-02-01",
    });
    const occs = occurrencesInRange([paused], "2026-12-01", "2027-02-28", "2026-12-23", "USD");
    assert.deepEqual(
      occs.map((o) => o.date),
      ["2026-12-10"],
    );
    const stats = computeStats([paused], 2026, 12, "2026-12-23", "USD", null);
    assert.equal(stats.spentThisMonth, 20);
    assert.equal(stats.remainingThisMonth, 0);
    assert.equal(stats.pausedMonthlySavings, 20);
    assert.equal(stats.pausedCount, 1);
  });
});
