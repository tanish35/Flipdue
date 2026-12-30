import { isValidDateString, stepRenewalDate } from "./dates.ts";
import type { BillingCycle } from "./types.ts";

export interface ScanPlan {
  amount: number;
  currency: string;
  cycle: BillingCycle;
}

export interface ScanService {
  slug: string;
  name: string;
  plans: ScanPlan[];
}

export interface FoundSubscription {
  slug: string;
  amount: number | null;
  currency: string;
  cycle: BillingCycle;
  nextRenewalDate: string | null;
  /** The name matched and an amount was read, so it is safe to add without asking. */
  confident: boolean;
  /** No amount was read, so this is the catalog's price. */
  priceGuessed: boolean;
}

/** Android apps whose presence suggests a subscription, by catalog slug. */
export const APP_PACKAGES: Record<string, string[]> = {
  netflix: ["com.netflix.mediaclient"],
  spotify: ["com.spotify.music"],
  "youtube-premium": ["com.google.android.apps.youtube.music"],
  chatgpt: ["com.openai.chatgpt"],
  claude: ["com.anthropic.claude"],
  "amazon-prime": ["com.amazon.avod.thirdpartyclient"],
  "google-one": ["com.google.android.apps.subscriptions.red"],
  "google-ai": ["com.google.android.apps.bard"],
  "apple-music": ["com.apple.android.music"],
  "disney-plus": ["com.disney.disneyplus"],
  canva: ["com.canva.editor"],
  jiohotstar: ["in.startv.hotstar"],
  "microsoft-365": ["com.microsoft.office.officehubrow"],
  notion: ["notion.id"],
  discord: ["com.discord"],
  "adobe-cc": ["com.adobe.lrmobile"],
  perplexity: ["ai.perplexity.app.android"],
  max: ["com.wbd.stream"],
  "1password": ["com.onepassword.android"],
  "playstation-plus": ["com.scee.psxandroid"],
  crunchyroll: ["com.crunchyroll.crunchyroid"],
  duolingo: ["com.duolingo"],
  audible: ["com.audible.application"],
  "proton-unlimited": ["ch.protonvpn.android", "ch.protonmail.android"],
  dropbox: ["com.dropbox.android"],
  obsidian: ["md.obsidian"],
  nordvpn: ["com.nordvpn.android"],
  "swiggy-one": ["in.swiggy.android"],
  "x-premium": ["com.twitter.android"],
  "uber-one": ["com.ubercab", "com.ubercab.eats"],
  "zomato-gold": ["com.application.zomato"],
  bitwarden: ["com.x8bit.bitwarden"],
  "linkedin-premium": ["com.linkedin.android"],
  sonyliv: ["com.sonyliv"],
  "nintendo-switch-online": ["com.nintendo.znca"],
  "telegram-premium": ["org.telegram.messenger"],
  strava: ["com.strava"],
  mullvad: ["net.mullvad.mullvadvpn"],
  expressvpn: ["com.expressvpn.vpn"],
  "kindle-unlimited": ["com.amazon.kindle"],
  peacock: ["com.peacocktv.peacockandroid"],
  "paramount-plus": ["com.cbs.app"],
  surfshark: ["com.surfshark.vpnclient.android"],
  headspace: ["com.getsomeheadspace.android"],
  calm: ["com.calm.android"],
  medium: ["com.medium.reader"],
  hulu: ["com.hulu.plus"],
};

/** Other ways a payment list may name a service. */
const ALSO_CALLED: Record<string, string[]> = {
  "youtube-premium": ["youtube"],
  chatgpt: ["openai"],
  claude: ["anthropic"],
  "amazon-prime": ["prime video"],
  "icloud-plus": ["icloud"],
  "google-ai": ["gemini"],
  jiohotstar: ["hotstar", "jiocinema"],
  "microsoft-365": ["office 365"],
  "adobe-cc": ["adobe"],
  max: ["hbo max"],
  "swiggy-one": ["swiggy"],
  "zomato-gold": ["zomato"],
  obsidian: ["obsidian"],
  "kindle-unlimited": ["kindle"],
};

/** Names that are also ordinary words, so they must be the whole line. */
const ORDINARY_WORDS = new Set(["max", "linear", "medium", "calm", "loom", "slack", "cursor", "discord", "notion", "peacock"]);

const simplify = (text: string) => text.toLowerCase().replace(/[^a-z0-9+]+/g, " ").trim();

function oneLetterApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const rest = (s: string, from: number) => s.slice(from);
  return (
    rest(a, i + 1) === rest(b, i + 1) || rest(a, i + 1) === rest(b, i) || rest(a, i) === rest(b, i + 1)
  );
}

export function namesService(line: string, service: ScanService): boolean {
  const text = simplify(line);
  const terms = [simplify(service.name), ...(ALSO_CALLED[service.slug] ?? [])];
  return terms.some((term) => {
    if (ORDINARY_WORDS.has(term)) return text === term;
    if (` ${text} `.includes(` ${term} `)) return true;
    if (term.length < 6) return false;
    if (text.replace(/ /g, "").includes(term.replace(/ /g, ""))) return true;
    return text.split(" ").some((word) => oneLetterApart(word, term));
  });
}

const CURRENCIES: Array<[RegExp, string]> = [
  [/₹|\brs\.?|\binr\b/i, "INR"],
  [/\$|\busd\b/i, "USD"],
  [/€|\beur\b/i, "EUR"],
  [/£|\bgbp\b/i, "GBP"],
];
const MARKED_AMOUNT = /(?:₹|\brs\.?|\binr\b|\$|\busd\b|€|\beur\b|£|\bgbp\b)\s*([\d,]+(?:\.\d{1,2})?)/i;
/** A line that is only a figure, perhaps with a currency sign read as some other character. */
const BARE_AMOUNT = /^\s*[%?zRF<]?\s?([\d,]+(?:\.\d{2})?)(?:\s*(?:\/|per\s)\s*\w+)?\s*$/;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = `(${MONTHS.join("|")})[a-z]*`;

export function readDate(line: string, today: string): string | null {
  const year = Number(today.slice(0, 4));
  const build = (d: number, m: number, y: number | null) => {
    const make = (yy: number) => `${yy}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const date = make(y ?? year);
    return isValidDateString(date) ? date : null;
  };
  const month = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;
  const fullYear = (y: string | undefined) => (y ? Number(y.length === 2 ? `20${y}` : y) : null);

  let m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+${MONTH}\\b(?:[\\s,'-]+(\\d{4}|\\d{2}))?`, "i").exec(line);
  if (m) return build(Number(m[1]), month(m[2]!), fullYear(m[3]));
  m = new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:[\\s,]+(\\d{4}))?`, "i").exec(line);
  if (m) return build(Number(m[2]), month(m[1]!), fullYear(m[3]));
  // Day first, as Indian and European lists write it.
  m = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/.exec(line);
  if (m) return build(Number(m[1]), Number(m[2]), fullYear(m[3]));
  return null;
}

function readCycle(text: string): BillingCycle | null {
  if (/\b(year|yearly|annual|annually|yr)\b/i.test(text)) return "yearly";
  if (/\b(quarter|quarterly)\b/i.test(text)) return "quarterly";
  if (/\b(week|weekly)\b/i.test(text)) return "weekly";
  if (/\b(month|monthly|mo)\b/i.test(text)) return "monthly";
  return null;
}

/** The date of the next charge, moving a past one forward by whole cycles. */
function upcoming(date: string, today: string, cycle: BillingCycle): string {
  let next = date;
  const anchor = Number(date.slice(8));
  for (let i = 0; next < today && i < 600; i += 1) next = stepRenewalDate(next, cycle, 1, null, anchor);
  return next;
}

/** Finds known services in the lines read from a screenshot, top to bottom. */
export function findSubscriptions(
  lines: string[],
  services: ScanService[],
  today: string,
  baseCurrency: string,
): FoundSubscription[] {
  const names = lines.flatMap((line, index) => {
    const service = services.find((s) => namesService(line, s));
    return service ? [{ index, service }] : [];
  });
  const found = new Map<string, FoundSubscription>();
  // One legible currency sign anywhere says what the whole list is in.
  const listCurrency = CURRENCIES.find(([pattern]) => lines.some((l) => pattern.test(l)))?.[1] ?? baseCurrency;

  names.forEach(({ index, service }, position) => {
    // A service's details run until the next service, or a few lines.
    const end = Math.min(names[position + 1]?.index ?? lines.length, index + 5);
    const block = lines.slice(index, end);
    const text = block.join("\n");
    if (/cancell?ed|revoked|expired|declined/i.test(text) || found.has(service.slug)) return;

    let currency = CURRENCIES.find(([pattern]) => pattern.test(text))?.[1] ?? listCurrency;
    const prices = service.plans.filter((p) => p.currency === currency);
    const marked = block.map((l) => MARKED_AMOUNT.exec(l)?.[1]).find(Boolean);
    const bare = block.slice(1).map((l) => (readDate(l, today) ? null : BARE_AMOUNT.exec(l)?.[1])).find(Boolean);
    let amount = Number((marked ?? bare ?? "").replace(/,/g, "")) || null;
    let trusted = Boolean(marked);
    if (!marked && amount !== null) {
      // A rupee sign is often read as a leading digit, so try without it.
      const known = prices.find((p) => p.amount === amount || String(p.amount) === String(amount).slice(1));
      if (known) {
        amount = known.amount;
        trusted = true;
      }
    }

    const plan = prices.find((p) => p.amount === amount);
    const cycle = readCycle(text) ?? plan?.cycle ?? "monthly";
    const priceGuessed = amount === null;
    if (amount === null) {
      const fallback = prices.find((p) => p.cycle === cycle) ?? service.plans[0];
      amount = fallback?.amount ?? null;
      currency = fallback?.currency ?? currency;
    }
    const date = block.map((l) => readDate(l, today)).find(Boolean) ?? null;

    found.set(service.slug, {
      slug: service.slug,
      amount,
      currency,
      cycle,
      nextRenewalDate: date ? upcoming(date, today, cycle) : null,
      confident: trusted,
      priceGuessed,
    });
  });

  return [...found.values()];
}

/** The entry in the list that this service most likely already is. */
export function findTracked<T extends { name: string; iconKey: string }>(
  service: { name: string; iconKey: string },
  subscriptions: T[],
): T | null {
  const name = service.name.toLowerCase();
  return (
    subscriptions.find((s) => s.name.toLowerCase() === name) ??
    subscriptions.find(
      (s) =>
        s.name.toLowerCase().startsWith(`${name} `) || (service.iconKey !== "custom" && s.iconKey === service.iconKey),
    ) ??
    null
  );
}

export interface AppUsage {
  name: string;
  /** Milliseconds since 1970. */
  installedAt: number;
  /** Zero when the phone has no record of it being opened. */
  lastUsed: number;
}

/** How far back the phone is asked about. */
export const USAGE_WINDOW_DAYS = 60;
export const IDLE_AFTER_DAYS = 30;

/** Days since any of the service's apps was opened, or null if none is installed. */
export function idleDays(slug: string, apps: AppUsage[], now: number): number | null {
  const day = 86_400_000;
  const names = APP_PACKAGES[slug] ?? [];
  const idle = apps
    .filter((app) => names.includes(app.name))
    // A fresh install has had no chance to be opened.
    .map((app) => Math.floor((now - Math.max(app.lastUsed || now - USAGE_WINDOW_DAYS * day, app.installedAt)) / day));
  return idle.length ? Math.max(0, Math.min(...idle)) : null;
}
