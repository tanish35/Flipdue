import type { PaymentAlert } from "./alerts.ts";
import type { Due } from "./types.ts";

const words = (s: string) => s.toLowerCase().replace(/[^a-z ]+/g, " ").split(/\s+/).filter((w) => w.length > 2);

export interface SettleMatch {
  due: Due;
  nameMatched: boolean;
}

/** Unsettled dues this credit could be paying, name matches first, then oldest. */
export function matchCredit(alert: PaymentAlert, dues: Due[], knownNames: Record<string, string[]> = {}): SettleMatch[] {
  if (alert.kind !== "credit" || alert.currency !== "INR") return [];
  const payer = words(alert.party ?? "");
  return dues
    .filter((d) => d.status !== "paid" && d.currency === "INR" && Math.abs(d.amount - alert.amount) < 1)
    .map((due) => {
      const names = [due.memberName, ...(knownNames[due.memberId] ?? [])].flatMap(words);
      return { due, nameMatched: names.some((n) => payer.includes(n)) };
    })
    .sort((a, b) => Number(b.nameMatched) - Number(a.nameMatched) || a.due.renewalDate.localeCompare(b.due.renewalDate));
}
