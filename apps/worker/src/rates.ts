import { FALLBACK_RATES_USD, type ExchangeRatesPayload } from "@cadence/shared";
import type { Env } from "./types.ts";

const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // Refresh every 12h

export async function getExchangeRates(env: Env): Promise<ExchangeRatesPayload> {
  const cached = await env.DB.prepare(
    `SELECT base, rates_json, updated_at FROM exchange_rates WHERE base = 'USD'`,
  ).first<{ base: string; rates_json: string; updated_at: string }>();

  if (cached) {
    const age = Date.now() - Date.parse(cached.updated_at);
    if (Number.isFinite(age) && age < CACHE_TTL_MS) {
      try {
        return {
          base: cached.base,
          rates: JSON.parse(cached.rates_json) as Record<string, number>,
          updatedAt: cached.updated_at,
        };
      } catch {
        // Fall through to refresh
      }
    }
  }

  // Free, keyless exchange rate endpoint
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
      if (data.result === "success" && data.rates && typeof data.rates === "object") {
        const updatedAt = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO exchange_rates (base, rates_json, updated_at)
           VALUES ('USD', ?, ?)
           ON CONFLICT(base) DO UPDATE SET rates_json = excluded.rates_json, updated_at = excluded.updated_at`,
        )
          .bind(JSON.stringify(data.rates), updatedAt)
          .run();
        return { base: "USD", rates: data.rates, updatedAt };
      }
    }
  } catch (err) {
    console.warn("Exchange rate fetch failed", err instanceof Error ? err.message : "unknown");
  }

  if (cached) {
    try {
      return {
        base: cached.base,
        rates: JSON.parse(cached.rates_json) as Record<string, number>,
        updatedAt: cached.updated_at,
      };
    } catch {
      // Fall through to static fallback
    }
  }

  return {
    base: "USD",
    rates: FALLBACK_RATES_USD,
    updatedAt: new Date().toISOString(),
  };
}
