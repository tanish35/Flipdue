import assert from "node:assert/strict";
import test from "node:test";
import { collectAlerts, dedupeAlerts, matchDebit, parseAlert, radarCards, type PaymentAlert, type StoredAlert } from "./alerts.ts";
import { readDate } from "./scan.ts";

// Every message below is synthetic: written to the usual shape of Indian bank and UPI
// texts, not copied from real ones. Replace or add to them with real samples.
const date = (text: string) => readDate(text, "2027-01-04");
const parse = (text: string) => parseAlert(text, date);

test("reads an upcoming autopay debit", () => {
  assert.deepEqual(parse("Rs.649.00 will be debited from A/c XX12 towards Netflix on 05-01-2027 for UPI AutoPay."), {
    kind: "upcoming_debit",
    amount: 649,
    currency: "INR",
    party: "Netflix",
    date: "2027-01-05",
  });
});

test("tells money out from money in", () => {
  assert.equal(parse("You paid ₹139 to Spotify on 4 Jan")?.kind, "debit");
  const credit = parse("Rs 199.00 credited to your A/c XX12 from RAHUL SHARMA via UPI");
  assert.equal(credit?.kind, "credit");
  assert.equal(credit?.party, "RAHUL SHARMA");
});

test("'paid you' is money in, named by who paid", () => {
  const alert = parse("Rahul Sharma paid you ₹199.00");
  assert.equal(alert?.kind, "credit");
  assert.equal(alert?.party, "Rahul Sharma");
});

test("a debit text that names who was credited is still money out", () => {
  const alert = parse("Acct XX12 debited for Rs 139.00 on 04-Jan-27; SPOTIFY credited. UPI:12345");
  assert.equal(alert?.kind, "debit");
  assert.equal(alert?.party, "SPOTIFY");
});

test("reads mandates being set up and revoked", () => {
  assert.equal(parse("UPI mandate of Rs 149 for Google One has been created")?.kind, "mandate_created");
  assert.equal(parse("Autopay of Rs 149 for Google One was cancelled")?.kind, "mandate_cancelled");
});

test("ignores OTPs and promotions", () => {
  assert.equal(parse("123456 is your OTP for payment of Rs 649 to Netflix"), null);
  assert.equal(parse("Get ₹500 cashback on your next recharge!"), null);
  assert.equal(parse("Your parcel has been delivered"), null);
});

const alert = (extra: Partial<PaymentAlert> & { seenAt: number }): PaymentAlert & { seenAt: number } => ({
  kind: "debit",
  amount: 139,
  currency: "INR",
  party: "Spotify",
  date: null,
  ...extra,
});
const at = new Date(2027, 0, 4, 12).getTime();

test("the same payment from SMS and the UPI app counts once", () => {
  const kept = dedupeAlerts([alert({ seenAt: at + 5000, party: null }), alert({ seenAt: at, date: "2027-01-04" })]);
  assert.equal(kept.length, 1);
  assert.equal(kept[0]!.seenAt, at);
});

test("two people paying the same amount stay two payments", () => {
  const kept = dedupeAlerts([
    alert({ seenAt: at, kind: "credit", party: "RAHUL SHARMA" }),
    alert({ seenAt: at + 1000, kind: "credit", party: "Priya Nair" }),
  ]);
  assert.equal(kept.length, 2);
});

const services = [
  { slug: "netflix", name: "Netflix", iconKey: "netflix" },
  { slug: "spotify", name: "Spotify", iconKey: "spotify" },
];
const subs = [
  { id: "1", name: "Netflix", iconKey: "netflix", price: 649, currency: "INR" },
  { id: "2", name: "Cult Fit", iconKey: "custom", price: 999, currency: "INR" },
];
const match = (extra: Partial<PaymentAlert>) => matchDebit({ ...alert({ seenAt: at }), ...extra }, subs, services);

test("matches a debit to what is tracked, and notices a new price", () => {
  assert.deepEqual(match({ party: "NETFLIX COM", amount: 649 }), { subscription: subs[0], priceChanged: false });
  assert.deepEqual(match({ party: "Netflix", amount: 699 }), { subscription: subs[0], priceChanged: true });
  assert.deepEqual(match({ party: "Cult Fit Gym", amount: 999 }), { subscription: subs[1], priceChanged: false });
});

test("suggests a known service that isn't tracked, and nothing otherwise", () => {
  assert.deepEqual(match({ party: "Spotify India" }), { suggestedService: services[1] });
  assert.equal(match({ party: "Sharma Stores" }), null);
  assert.equal(match({ party: null }), null);
  assert.equal(match({ party: "Netflix", kind: "credit" }), null);
});

test("keeps parsed fields only, and forgets after 90 days", () => {
  const inbox = [
    { text: "Rs 649 will be debited towards Netflix on 5 Jan", at: new Date(2026, 11, 30).getTime() },
    { text: "123456 is your OTP for Rs 649", at },
  ];
  const stored = collectAlerts([], inbox, at);
  assert.equal(stored.length, 1);
  assert.equal(stored[0]!.date, "2027-01-05");
  assert.ok(!("text" in stored[0]!));
  assert.equal(collectAlerts(stored, [], at + 91 * 86_400_000).length, 0);
});

test("a dismissed alert stays dismissed when it is announced again", () => {
  const inbox = [{ text: "You paid ₹139 to Spotify", at }];
  const stored = collectAlerts([], inbox, at).map((a) => ({ ...a, dismissed: true }));
  const again = collectAlerts(stored, [{ text: "Rs 139 paid to Spotify", at: at + 1000 }], at);
  assert.deepEqual(again.map((a) => a.dismissed), [true]);
});

const tracked = (extra: object = {}) => [
  { id: "1", name: "Netflix", iconKey: "netflix", price: 649, currency: "INR", status: "active", canceledAt: null as string | null, ...extra },
];
const stored = (extra: Partial<StoredAlert> = {}): StoredAlert => ({
  id: "a",
  kind: "debit",
  amount: 649,
  currency: "INR",
  party: "Netflix",
  date: null,
  seenAt: at,
  ...extra,
});
const kinds = (alerts: StoredAlert[], subs = tracked()) => radarCards(alerts, subs, services, "2027-01-04").map((c) => c.kind);

test("says nothing about an expected charge", () => {
  assert.deepEqual(kinds([stored()]), []);
  assert.deepEqual(kinds([stored({ kind: "upcoming_debit", date: "2027-01-05" })]), ["upcoming"]);
  assert.deepEqual(kinds([stored({ kind: "upcoming_debit", date: "2027-01-02" })]), []);
});

test("flags a new price, a charge after cancelling, and a new service", () => {
  assert.deepEqual(kinds([stored({ amount: 699 })]), ["price"]);
  const canceled = tracked({ status: "canceled", canceledAt: "2027-01-01" });
  assert.deepEqual(kinds([stored()], canceled), ["after_cancel"]);
  assert.deepEqual(kinds([stored({ date: "2026-12-05" })], canceled), []);
  assert.deepEqual(kinds([stored({ party: "Spotify" })]), ["new"]);
  assert.deepEqual(kinds([stored({ party: "Cult Fit", kind: "mandate_created" })]), ["new"]);
  assert.deepEqual(kinds([stored({ party: "Sharma Stores" })]), []);
});

test("one card stands for all alerts about the same thing", () => {
  const cards = radarCards(
    [stored({ amount: 699 }), stored({ id: "b", amount: 699, seenAt: at + 86_400_000 })],
    tracked(),
    services,
    "2027-01-04",
  );
  assert.equal(cards.length, 1);
  assert.deepEqual(cards[0]!.ids, ["b", "a"]);
});
