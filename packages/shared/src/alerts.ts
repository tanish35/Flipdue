import { addDays, diffDays, stepRenewalDate } from "./dates.ts";
import { findTracked, namesService, readDate } from "./scan.ts";

export type AlertKind = "upcoming_debit" | "debit" | "credit" | "mandate_created" | "mandate_cancelled";

export interface PaymentAlert {
  kind: AlertKind;
  amount: number;
  currency: string;
  /** Merchant for debits, payer for credits. */
  party: string | null;
  date: string | null; // YYYY-MM-DD the money moves, if the text says
}

const AMOUNT = /(?:₹|\brs\.?|\binr\b)\s*([\d,]+(?:\.\d{1,2})?)/i;
const OTP = /\botp\b|one[- ]time password|verification code/i;
const PARTY_END = String.raw`(?=\s+(?:on|is|was|has|will|via|ref|upi|for|from a\/c)\b|[.,;(]|$)`;
const after = (words: string) =>
  new RegExp(String.raw`\b(?:${words})\s+(?!rs\b|inr\b|₹|a\/c|your\b)(.+?)${PARTY_END}`, "i");

// Checked in order. Written without real samples, so expect to adjust as they arrive.
const RULES: Array<{ kind: AlertKind; when: RegExp; party: RegExp[] }> = [
  {
    kind: "upcoming_debit",
    when: /will be (?:auto[- ]?)?debited|scheduled .*debit|upcoming .*(?:mandate|autopay)/i,
    party: [after("towards|for|to")],
  },
  { kind: "mandate_cancelled", when: /(?:mandate|autopay).*(?:revoked|cancell?ed)/i, party: [after("towards|for|to")] },
  { kind: "mandate_created", when: /(?:mandate|autopay).*(?:created|registered|set ?up)/i, party: [after("towards|for|to")] },
  // "Rahul paid you" is money in, so it has to be read before "paid".
  { kind: "credit", when: /\b(?:paid|sent) you\b/i, party: [/^(.+?)\s+(?:has )?(?:paid|sent) you\b/i] },
  // Banks write "your account debited; SHOP credited", so "debited" rules out money in.
  { kind: "credit", when: /^(?![\s\S]*\bdebited\b)[\s\S]*\b(?:received|credited)\b/i, party: [after("from|by")] },
  {
    kind: "debit",
    when: /\b(?:debited|paid|sent|spent)\b/i,
    party: [/;\s*([^;.]+?)\s+credited\b/i, after("to|towards|at")],
  },
];

export function parseAlert(text: string, readDate: (s: string) => string | null): PaymentAlert | null {
  if (OTP.test(text)) return null;
  const amount = Number(AMOUNT.exec(text)?.[1]?.replace(/,/g, ""));
  const rule = RULES.find((r) => r.when.test(text));
  if (!rule || !(amount > 0)) return null;
  const party = rule.party.map((p) => p.exec(text)?.[1]?.trim()).find(Boolean) ?? null;
  return { kind: rule.kind, amount, currency: "INR", party, date: readDate(text) };
}

function localDay(ms: number): string {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

const nameWords = (name: string) => name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);

/** Banks and apps spell names differently, so one shared word, or a missing name, is enough. */
function sameParty(a: string | null, b: string | null): boolean {
  if (!a || !b) return true;
  const other = new Set(nameWords(b));
  return nameWords(a).some((w) => other.has(w));
}

/** The same payment announced by SMS and by the UPI app counts once. */
export function dedupeAlerts<T extends PaymentAlert & { seenAt: number }>(alerts: T[]): T[] {
  const kept: T[] = [];
  for (const alert of [...alerts].sort((a, b) => a.seenAt - b.seenAt)) {
    const repeat = kept.some(
      (k) =>
        k.kind === alert.kind &&
        k.amount === alert.amount &&
        (k.date ?? localDay(k.seenAt)) === (alert.date ?? localDay(alert.seenAt)) &&
        sameParty(k.party, alert.party),
    );
    if (!repeat) kept.push(alert);
  }
  return kept;
}

export type DebitMatch<S, C> = { subscription: S; priceChanged: boolean } | { suggestedService: C };

/** What a debit is for: something already tracked, a known service that isn't, or unknown. */
export function matchDebit<
  S extends { name: string; iconKey: string; price: number; currency: string },
  C extends { slug: string; name: string; iconKey: string },
>(alert: PaymentAlert, subscriptions: S[], services: C[]): DebitMatch<S, C> | null {
  if (alert.kind === "credit" || !alert.party) return null;
  const party = alert.party;
  const service = services.find((s) => namesService(party, { ...s, plans: [] }));
  const subscription =
    (service ? findTracked(service, subscriptions) : null) ??
    // Entries the catalog doesn't know, such as a gym, matched on their own name.
    subscriptions.find((s) => namesService(party, { slug: "", name: s.name, plans: [] }));
  if (subscription) {
    const priceChanged = subscription.currency === alert.currency && Math.abs(subscription.price - alert.amount) > 0.5;
    return { subscription, priceChanged };
  }
  return service ? { suggestedService: service } : null;
}

export interface StoredAlert extends PaymentAlert {
  id: string;
  /** Milliseconds since 1970, when the notification arrived. */
  seenAt: number;
  dismissed?: boolean;
}

const KEEP_MS = 90 * 86_400_000;

/**
 * Parses what the phone queued and folds it into what is already stored. Only parsed
 * fields come out: the message text is not kept.
 */
export function collectAlerts(
  stored: StoredAlert[],
  inbox: Array<{ text: string; at: number }>,
  now: number,
): StoredAlert[] {
  const fresh = inbox.flatMap(({ text, at }) => {
    const sent = localDay(at);
    const alert = parseAlert(text, (line) => {
      const date = readDate(line, sent);
      // "5 Jan" read in December means next month, not eleven months ago.
      if (date && diffDays(date, sent) > 180) return stepRenewalDate(date, "yearly", 1);
      return date;
    });
    return alert ? [{ ...alert, id: `${at}-${alert.kind}-${alert.amount}`, seenAt: at }] : [];
  });
  return dedupeAlerts<StoredAlert>([...stored, ...fresh]).filter((a) => now - a.seenAt < KEEP_MS);
}

export interface RadarCardData<S, C> {
  kind: "after_cancel" | "price" | "upcoming" | "new";
  /** The latest alert behind the card. */
  alert: StoredAlert;
  /** Every alert the card stands for, so dismissing it doesn't bring back an older one. */
  ids: string[];
  subscription: S | null;
  service: C | null;
}

/** What is worth telling the user about, newest first, one card per subscription or payee. */
export function radarCards<
  S extends { id: string; name: string; iconKey: string; price: number; currency: string; status: string; canceledAt: string | null },
  C extends { slug: string; name: string; iconKey: string },
>(alerts: StoredAlert[], subscriptions: S[], services: C[], today: string): Array<RadarCardData<S, C>> {
  const cards = new Map<string, RadarCardData<S, C>>();
  for (const alert of [...alerts].sort((a, b) => b.seenAt - a.seenAt)) {
    if (alert.dismissed || alert.kind === "credit" || alert.kind === "mandate_cancelled") continue;
    const match = matchDebit(alert, subscriptions, services);
    const subscription = match && "subscription" in match ? match.subscription : null;
    const service = match && "suggestedService" in match ? match.suggestedService : null;
    const day = alert.date ?? localDay(alert.seenAt);

    let kind: RadarCardData<S, C>["kind"] | null = null;
    if (subscription?.status === "canceled") {
      const after = subscription.canceledAt !== null && day >= subscription.canceledAt;
      if (after && (alert.kind === "debit" || alert.kind === "upcoming_debit")) kind = "after_cancel";
    } else if (subscription) {
      if ("priceChanged" in match! && match.priceChanged) kind = "price";
      // With no date in the text, "will be debited" is only news for a day or two.
      else if (alert.kind === "upcoming_debit" && diffDays(today, alert.date ?? addDays(day, 1)) >= 0) kind = "upcoming";
    } else if (service || (alert.kind === "mandate_created" && alert.party)) {
      kind = "new";
    }
    if (!kind) continue;

    const key = subscription?.id ?? service?.slug ?? alert.party!.toLowerCase();
    const card = cards.get(key);
    if (card) card.ids.push(alert.id);
    else cards.set(key, { kind, alert, ids: [alert.id], subscription, service });
  }
  return [...cards.values()];
}
