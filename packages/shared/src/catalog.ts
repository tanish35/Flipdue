import type { BillingCycle, CatalogPlanPrice, ResolvedPlanPrice, ServicePreset } from "./types.ts";

export const PRICING_REGIONS: Array<{ code: string; label: string; currency: string }> = [
  { code: "US", label: "United States", currency: "USD" },
  { code: "IN", label: "India", currency: "INR" },
  { code: "GB", label: "United Kingdom", currency: "GBP" },
  { code: "EU", label: "Europe (EUR)", currency: "EUR" },
  { code: "CA", label: "Canada", currency: "CAD" },
  { code: "AU", label: "Australia", currency: "AUD" },
];

export function currencyToDefaultRegion(currency?: string | null): string {
  const code = (currency ?? "USD").toUpperCase();
  const match = PRICING_REGIONS.find((r) => r.currency === code);
  return match?.code ?? "US";
}

export function resolvePlanPrice(
  prices: CatalogPlanPrice[],
  preferredRegion?: string | null,
  preferredCurrency?: string | null,
): ResolvedPlanPrice | null {
  if (!prices.length) return null;
  const region = preferredRegion?.toUpperCase();
  const currency = preferredCurrency?.toUpperCase();

  if (region) {
    const exactRegion = prices.find((p) => p.regionCode.toUpperCase() === region);
    if (exactRegion) {
      return {
        regionCode: exactRegion.regionCode,
        currency: exactRegion.currency,
        amount: exactRegion.amount,
        priceNote: exactRegion.priceNote,
        isRegionalMatch: true,
      };
    }
  }

  if (currency) {
    const exactCurrency = prices.find((p) => p.currency.toUpperCase() === currency);
    if (exactCurrency) {
      return {
        regionCode: exactCurrency.regionCode,
        currency: exactCurrency.currency,
        amount: exactCurrency.amount,
        priceNote: exactCurrency.priceNote,
        isRegionalMatch: true,
      };
    }
  }

  const fallback = prices.find((p) => p.regionCode === "US") ?? prices.find((p) => p.currency === "USD") ?? prices[0]!;
  return {
    regionCode: fallback.regionCode,
    currency: fallback.currency,
    amount: fallback.amount,
    priceNote: fallback.priceNote,
    isRegionalMatch: false,
  };
}

export function formatCyclePriceSuffix(cycle: BillingCycle, intervalDays?: number | null): string {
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

export const SUPPORTED_CURRENCIES: Array<{ code: string; symbol: string; name: string }> = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  { code: "CAD", symbol: "CA$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar" },
  { code: "AED", symbol: "AED", name: "UAE Dirham" },
  { code: "CHF", symbol: "CHF", name: "Swiss Franc" },
  { code: "CNY", symbol: "¥", name: "Chinese Yuan" },
  { code: "KRW", symbol: "₩", name: "South Korean Won" },
];

export const DEFAULT_CATEGORIES = [
  "Entertainment",
  "Productivity",
  "Cloud & Storage",
  "Developer Tools",
  "AI",
  "Design",
  "Health & Fitness",
  "News & Reading",
  "Utilities",
  "Finance",
  "Rent",
  "Loan EMI",
  "Insurance",
  "Investment",
  "Domains",
  "Other",
];

export const DEFAULT_PAYMENT_METHODS = [
  "Credit Card",
  "Debit Card",
  "UPI / AutoPay",
  "Apple Pay",
  "Google Pay",
  "PayPal",
  "Bank Transfer",
];

export const SERVICE_PRESETS: ServicePreset[] = [
  // Core & Media
  { key: "spotify", name: "Spotify", bg: "#0F0F0F", fg: "#1ED760", category: "Entertainment", defaultPrice: 12.99, currency: "USD", cycle: "monthly" },
  { key: "netflix", name: "Netflix", bg: "#141414", fg: "#E50914", category: "Entertainment", defaultPrice: 17.99, currency: "USD", cycle: "monthly" },
  { key: "youtube", name: "YouTube Premium", bg: "#FF0000", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 13.99, currency: "USD", cycle: "monthly" },
  { key: "apple-music", name: "Apple Music", bg: "#FA243C", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 10.99, currency: "USD", cycle: "monthly" },
  { key: "apple-one", name: "Apple One", bg: "#18181B", fg: "#FFFFFF", category: "Cloud & Storage", defaultPrice: 19.95, currency: "USD", cycle: "monthly" },
  { key: "prime", name: "Amazon Prime", bg: "#00A8E1", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 14.99, currency: "USD", cycle: "monthly" },
  { key: "disney-plus", name: "Disney+", bg: "#0B1D51", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 13.99, currency: "USD", cycle: "monthly" },
  { key: "hbo-max", name: "Max", bg: "#002BE7", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 16.99, currency: "USD", cycle: "monthly" },
  { key: "hulu", name: "Hulu", bg: "#040405", fg: "#1CE783", category: "Entertainment", defaultPrice: 9.99, currency: "USD", cycle: "monthly" },
  { key: "crunchyroll", name: "Crunchyroll", bg: "#F47521", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 7.99, currency: "USD", cycle: "monthly" },
  { key: "twitch", name: "Twitch", bg: "#9146FF", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 4.99, currency: "USD", cycle: "monthly" },
  { key: "discord", name: "Discord Nitro", bg: "#5865F2", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 9.99, currency: "USD", cycle: "monthly" },
  { key: "playstation", name: "PlayStation+", bg: "#003791", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 9.99, currency: "USD", cycle: "monthly" },
  { key: "xbox", name: "Game Pass", bg: "#107C10", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 11.99, currency: "USD", cycle: "monthly" },
  { key: "audible", name: "Audible", bg: "#F8991D", fg: "#FFFFFF", category: "Entertainment", defaultPrice: 14.95, currency: "USD", cycle: "monthly" },

  // AI & Assistants
  { key: "chatgpt", name: "ChatGPT Plus", bg: "#10A37F", fg: "#FFFFFF", category: "AI", defaultPrice: 20.0, currency: "USD", cycle: "monthly" },
  { key: "claude", name: "Claude Pro", bg: "#D97757", fg: "#FFFFFF", category: "AI", defaultPrice: 20.0, currency: "USD", cycle: "monthly" },
  { key: "perplexity", name: "Perplexity", bg: "#1F2937", fg: "#20B8CD", category: "AI", defaultPrice: 20.0, currency: "USD", cycle: "monthly" },
  { key: "cursor", name: "Cursor", bg: "#111111", fg: "#FFFFFF", category: "AI", defaultPrice: 20.0, currency: "USD", cycle: "monthly" },
  { key: "midjourney", name: "Midjourney", bg: "#0F172A", fg: "#FFFFFF", category: "AI", defaultPrice: 10.0, currency: "USD", cycle: "monthly" },

  // Productivity & Design
  { key: "figma", name: "Figma", bg: "#1E1E1E", fg: "#FFFFFF", category: "Design", defaultPrice: 16.0, currency: "USD", cycle: "monthly" },
  { key: "notion", name: "Notion", bg: "#FFFFFF", fg: "#111111", category: "Productivity", defaultPrice: 10.0, currency: "USD", cycle: "monthly" },
  { key: "linear", name: "Linear", bg: "#5E6AD2", fg: "#FFFFFF", category: "Productivity", defaultPrice: 10.0, currency: "USD", cycle: "monthly" },
  { key: "slack", name: "Slack", bg: "#4A154B", fg: "#FFFFFF", category: "Productivity", defaultPrice: 8.75, currency: "USD", cycle: "monthly" },
  { key: "adobe", name: "Adobe CC", bg: "#FF0000", fg: "#FFFFFF", category: "Design", defaultPrice: 59.99, currency: "USD", cycle: "monthly" },
  { key: "canva", name: "Canva Pro", bg: "#00C4CC", fg: "#FFFFFF", category: "Design", defaultPrice: 14.99, currency: "USD", cycle: "monthly" },
  { key: "obsidian", name: "Obsidian", bg: "#7C3AED", fg: "#FFFFFF", category: "Productivity", defaultPrice: 4.0, currency: "USD", cycle: "monthly" },
  { key: "raycast", name: "Raycast", bg: "#FF6363", fg: "#FFFFFF", category: "Productivity", defaultPrice: 8.0, currency: "USD", cycle: "monthly" },
  { key: "1password", name: "1Password", bg: "#1A8CFF", fg: "#FFFFFF", category: "Utilities", defaultPrice: 2.99, currency: "USD", cycle: "monthly" },
  { key: "zoom", name: "Zoom Pro", bg: "#2D8CFF", fg: "#FFFFFF", category: "Productivity", defaultPrice: 15.99, currency: "USD", cycle: "monthly" },
  { key: "loom", name: "Loom", bg: "#625DF5", fg: "#FFFFFF", category: "Productivity", defaultPrice: 12.5, currency: "USD", cycle: "monthly" },
  { key: "microsoft-365", name: "Microsoft 365", bg: "#D83B01", fg: "#FFFFFF", category: "Productivity", defaultPrice: 6.99, currency: "USD", cycle: "monthly" },

  // Cloud & Developer Tools
  { key: "google-one", name: "Google One", bg: "#FFFFFF", fg: "#4285F4", category: "Cloud & Storage", defaultPrice: 2.99, currency: "USD", cycle: "monthly" },
  { key: "dropbox", name: "Dropbox", bg: "#0061FF", fg: "#FFFFFF", category: "Cloud & Storage", defaultPrice: 11.99, currency: "USD", cycle: "monthly" },
  { key: "icloud", name: "iCloud+", bg: "#3B82F6", fg: "#FFFFFF", category: "Cloud & Storage", defaultPrice: 2.99, currency: "USD", cycle: "monthly" },
  { key: "github", name: "GitHub Pro", bg: "#18181B", fg: "#FFFFFF", category: "Developer Tools", defaultPrice: 4.0, currency: "USD", cycle: "monthly" },
  { key: "vercel", name: "Vercel Pro", bg: "#000000", fg: "#FFFFFF", category: "Developer Tools", defaultPrice: 20.0, currency: "USD", cycle: "monthly" },
  { key: "cloudflare", name: "Cloudflare", bg: "#F38020", fg: "#FFFFFF", category: "Developer Tools", defaultPrice: 20.0, currency: "USD", cycle: "monthly" },
  { key: "supabase", name: "Supabase", bg: "#1C1C1C", fg: "#3ECF8E", category: "Developer Tools", defaultPrice: 25.0, currency: "USD", cycle: "monthly" },
  { key: "netlify", name: "Netlify", bg: "#00C7B7", fg: "#0E1E25", category: "Developer Tools", defaultPrice: 19.0, currency: "USD", cycle: "monthly" },
  { key: "aws", name: "AWS", bg: "#232F3E", fg: "#FF9900", category: "Cloud & Storage", defaultPrice: 15.0, currency: "USD", cycle: "monthly" },
  { key: "digitalocean", name: "DigitalOcean", bg: "#0080FF", fg: "#FFFFFF", category: "Developer Tools", defaultPrice: 6.0, currency: "USD", cycle: "monthly" },
  { key: "domain", name: "Domain", bg: "#F97316", fg: "#FFFFFF", category: "Developer Tools", defaultPrice: 12.0, currency: "USD", cycle: "yearly" },

  // Debrid & downloads
  { key: "torbox", name: "TorBox", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 3.0, currency: "USD", cycle: "monthly", domain: "torbox.app" },
  { key: "real-debrid", name: "Real-Debrid", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 3.0, currency: "EUR", cycle: "monthly", domain: "real-debrid.com" },
  { key: "alldebrid", name: "AllDebrid", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 2.99, currency: "EUR", cycle: "monthly", domain: "alldebrid.com" },
  { key: "premiumize", name: "Premiumize", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 9.99, currency: "EUR", cycle: "monthly", domain: "premiumize.me" },
  { key: "debrid-link", name: "Debrid-Link", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 3.0, currency: "EUR", cycle: "monthly", domain: "debrid-link.com" },
  { key: "offcloud", name: "Offcloud", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 9.99, currency: "USD", cycle: "monthly", domain: "offcloud.com" },
  { key: "deepbrid", name: "Deepbrid", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 3.99, currency: "EUR", cycle: "monthly", domain: "deepbrid.com" },
  { key: "mega-debrid", name: "Mega-Debrid", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 3.0, currency: "EUR", cycle: "monthly", domain: "mega-debrid.eu" },
  { key: "putio", name: "put.io", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 9.99, currency: "USD", cycle: "monthly", domain: "put.io" },
  { key: "seedr", name: "Seedr", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 6.95, currency: "USD", cycle: "monthly", domain: "seedr.cc" },
  { key: "easynews", name: "Easynews", bg: "#FFFFFF", fg: "#111111", category: "Cloud & Storage", defaultPrice: 9.99, currency: "USD", cycle: "monthly", domain: "easynews.com" },

  // Reading, Fitness & Everyday
  { key: "duolingo", name: "Duolingo", bg: "#58CC02", fg: "#FFFFFF", category: "Health & Fitness", defaultPrice: 6.99, currency: "USD", cycle: "monthly" },
  { key: "strava", name: "Strava", bg: "#FC4C02", fg: "#FFFFFF", category: "Health & Fitness", defaultPrice: 11.99, currency: "USD", cycle: "monthly" },
  { key: "headspace", name: "Headspace", bg: "#F47D31", fg: "#FFFFFF", category: "Health & Fitness", defaultPrice: 12.99, currency: "USD", cycle: "monthly" },
  { key: "gym", name: "Gym", bg: "#0F172A", fg: "#34D399", category: "Health & Fitness", defaultPrice: 35.0, currency: "USD", cycle: "monthly" },
  { key: "medium", name: "Medium", bg: "#111111", fg: "#FFFFFF", category: "News & Reading", defaultPrice: 5.0, currency: "USD", cycle: "monthly" },
  { key: "substack", name: "Substack", bg: "#FF6719", fg: "#FFFFFF", category: "News & Reading", defaultPrice: 5.0, currency: "USD", cycle: "monthly" },
  { key: "uber-one", name: "Uber One", bg: "#09090B", fg: "#FFFFFF", category: "Utilities", defaultPrice: 9.99, currency: "USD", cycle: "monthly" },
  { key: "generic", name: "Custom", bg: "#27272A", fg: "#FFFFFF", category: "Other", defaultPrice: 9.99, currency: "USD", cycle: "monthly" },
];

export const PRESET_BY_KEY = new Map<string, ServicePreset>(
  SERVICE_PRESETS.map((preset) => [preset.key, preset]),
);

export function guessPreset(name: string): ServicePreset | null {
  const lower = name.trim().toLowerCase();
  if (!lower) return null;
  for (const preset of SERVICE_PRESETS) {
    if (preset.key === "generic") continue;
    if (lower.includes(preset.key) || lower.includes(preset.name.toLowerCase().split(" ")[0] ?? "")) {
      return preset;
    }
  }
  return null;
}
