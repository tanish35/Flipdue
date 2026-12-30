import assert from "node:assert/strict";
import test from "node:test";
import type { PaymentAlert } from "./alerts.ts";
import { matchCredit } from "./settle.ts";
import type { Due } from "./types.ts";

const due = (extra: Partial<Due> = {}): Due => ({
  id: "d1",
  memberId: "m1",
  memberName: "Rahul",
  ownerName: "Me",
  subscriptionId: "s1",
  subscriptionName: "Netflix",
  renewalDate: "2027-01-05",
  amount: 199,
  currency: "INR",
  status: "unpaid",
  payToken: "t",
  canPayByUpi: true,
  ...extra,
});
const credit: PaymentAlert = { kind: "credit", amount: 199, currency: "INR", party: "RAHUL SHARMA", date: null };

test("needs the amount to match an unpaid rupee due", () => {
  assert.equal(matchCredit(credit, [due({ amount: 250 })]).length, 0);
  assert.equal(matchCredit(credit, [due({ status: "paid" })]).length, 0);
  assert.equal(matchCredit(credit, [due({ currency: "USD" })]).length, 0);
  assert.equal(matchCredit({ ...credit, currency: "USD" }, [due()]).length, 0);
  assert.equal(matchCredit({ ...credit, kind: "debit" }, [due()]).length, 0);
  assert.equal(matchCredit(credit, [due({ status: "claimed" })]).length, 1);
});

test("puts the name match first, then the oldest", () => {
  const priya = due({ id: "d2", memberId: "m2", memberName: "Priya", renewalDate: "2026-12-05" });
  const matches = matchCredit(credit, [priya, due()]);
  assert.deepEqual(matches.map((m) => [m.due.id, m.nameMatched]), [["d1", true], ["d2", false]]);
});

test("remembers a name the payer has used before", () => {
  const paidByDad: PaymentAlert = { ...credit, party: "SURESH KUMAR" };
  assert.equal(matchCredit(paidByDad, [due()])[0]!.nameMatched, false);
  assert.equal(matchCredit(paidByDad, [due()], { m1: ["Suresh Kumar"] })[0]!.nameMatched, true);
});
