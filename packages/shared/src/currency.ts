import { SUPPORTED_CURRENCIES } from "./catalog.ts";
import type { BillingCycle, ExchangeRatesPayload } from "./types.ts";

const CURRENCY_SYMBOLS = new Map(SUPPORTED_CURRENCIES.map((c) => [c.code, c.symbol]));

export const FALLBACK_RATES_USD: Record<string, number> = {
  USD: 1,
  INR: 84.5,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 154,
  CAD: 1.4,
  AUD: 1.54,
  SGD: 1.34,
  AED: 3.67,
  CHF: 0.88,
  CNY: 7.25,
  KRW: 1395,
};

export function currencySymbol(code: string): string {
  return CURRENCY_SYMBOLS.get(code.toUpperCase()) ?? code.toUpperCase();
}

export function formatMoney(amount: number, currency: string, opts?: { compact?: boolean }): string {
  const upper = currency.toUpperCase();
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: upper,
      minimumFractionDigits: opts?.compact && Number.isInteger(safe) ? 0 : upper === "JPY" || upper === "KRW" ? 0 : 2,
      maximumFractionDigits: upper === "JPY" || upper === "KRW" ? 0 : 2,
    }).format(safe);
  } catch {
    return `${currencySymbol(upper)}${safe.toFixed(2)}`;
  }
}

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  ratesPayload?: ExchangeRatesPayload | null,
): number {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  if (from === to) return amount;

  const base = ratesPayload?.base.toUpperCase() ?? "USD";
  const rates = ratesPayload?.rates ?? FALLBACK_RATES_USD;

  const fromRate = from === base ? 1 : rates[from];
  const toRate = to === base ? 1 : rates[to];

  if (fromRate && toRate) {
    return (amount / fromRate) * toRate;
  }

  // Secondary fallback via static USD map
  const fallbackFrom = FALLBACK_RATES_USD[from];
  const fallbackTo = FALLBACK_RATES_USD[to];
  if (fallbackFrom && fallbackTo) {
    return (amount / fallbackFrom) * fallbackTo;
  }
  return amount;
}

export function monthlyEquivalent(price: number, cycle: BillingCycle, intervalDays?: number | null): number {
  switch (cycle) {
    case "weekly":
      return (price * 52) / 12;
    case "biweekly":
      return (price * 26) / 12;
    case "monthly":
      return price;
    case "quarterly":
      return price / 3;
    case "semiannual":
      return price / 6;
    case "yearly":
      return price / 12;
    case "custom": {
      const days = Math.max(1, intervalDays ?? 30);
      return (price * 30.4375) / days;
    }
  }
}

export function yearlyEquivalent(price: number, cycle: BillingCycle, intervalDays?: number | null): number {
  return monthlyEquivalent(price, cycle, intervalDays) * 12;
}

export function cycleShortLabel(cycle: BillingCycle, intervalDays?: number | null): string {
  switch (cycle) {
    case "weekly":
      return "/wk";
    case "biweekly":
      return "/2wk";
    case "monthly":
      return "/mo";
    case "quarterly":
      return "/qtr";
    case "semiannual":
      return "/6mo";
    case "yearly":
      return "/yr";
    case "custom":
      return `/${intervalDays ?? 30}d`;
  }
}
