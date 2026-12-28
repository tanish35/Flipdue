#!/usr/bin/env node
/**
 * Validates apps/worker/data/catalog-seed.json and emits
 * apps/worker/migrations/0003_subscription_catalog.sql
 *
 * Run: node apps/worker/scripts/build-catalog-migration.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workerDir = path.resolve(__dirname, "..");
const seedPath = path.join(workerDir, "data", "catalog-seed.json");
const outPath = path.join(workerDir, "migrations", "0003_subscription_catalog.sql");

const VALID_CYCLES = new Set([
  "weekly",
  "biweekly",
  "monthly",
  "quarterly",
  "semiannual",
  "yearly",
  "custom",
]);

function sqlStr(value) {
  if (value === null || value === undefined) return "NULL";
  return `'${String(value).replace(/'/g, "''")}'`;
}

function sqlNum(value) {
  if (value === null || value === undefined) return "NULL";
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Invalid number: ${value}`);
  return String(Math.round(n * 100) / 100);
}

function sqlInt(value) {
  if (value === null || value === undefined) return "NULL";
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n)) throw new Error(`Invalid integer: ${value}`);
  return String(n);
}

function faviconUrl(domain) {
  return `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${domain}&size=128`;
}

const seed = JSON.parse(fs.readFileSync(seedPath, "utf8"));
const verifiedAt = seed.verifiedAt || "2026-12-28";

if (!Array.isArray(seed.services) || seed.services.length === 0) {
  throw new Error("catalog-seed.json must contain a non-empty services array");
}

const seenSlugs = new Set();
const seenPlanIds = new Set();
const lines = [];

lines.push("-- Flipdue Subscription Catalog (Services, Tiers & Regional Pricing)");
lines.push(`-- Generated from apps/worker/data/catalog-seed.json (verified ${verifiedAt})`);
lines.push("PRAGMA foreign_keys = ON;");
lines.push("");
lines.push(`CREATE TABLE IF NOT EXISTS catalog_services (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon_key TEXT NOT NULL DEFAULT 'custom',
  icon_bg TEXT NOT NULL DEFAULT '#18181B',
  domain TEXT NOT NULL,
  logo_url TEXT NOT NULL,
  website_url TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  default_currency TEXT NOT NULL DEFAULT 'USD',
  popularity INTEGER NOT NULL DEFAULT 50,
  aliases_json TEXT NOT NULL DEFAULT '[]',
  has_regional_pricing INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);`);
lines.push("CREATE INDEX IF NOT EXISTS idx_catalog_services_category ON catalog_services(category);");
lines.push("CREATE INDEX IF NOT EXISTS idx_catalog_services_popularity ON catalog_services(popularity DESC);");
lines.push("");
lines.push(`CREATE TABLE IF NOT EXISTS catalog_plans (
  id TEXT PRIMARY KEY,
  service_slug TEXT NOT NULL REFERENCES catalog_services(slug) ON DELETE CASCADE,
  name TEXT NOT NULL,
  billing_cycle TEXT NOT NULL,
  interval_days INTEGER,
  is_popular INTEGER NOT NULL DEFAULT 0,
  features_short TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);`);
lines.push("CREATE INDEX IF NOT EXISTS idx_catalog_plans_service ON catalog_plans(service_slug);");
lines.push("");
lines.push(`CREATE TABLE IF NOT EXISTS catalog_plan_prices (
  plan_id TEXT NOT NULL REFERENCES catalog_plans(id) ON DELETE CASCADE,
  region_code TEXT NOT NULL,
  currency TEXT NOT NULL,
  amount REAL NOT NULL,
  price_note TEXT NOT NULL DEFAULT '',
  verified_at TEXT NOT NULL,
  PRIMARY KEY (plan_id, region_code)
);`);
lines.push("CREATE INDEX IF NOT EXISTS idx_catalog_prices_currency ON catalog_plan_prices(currency);");
lines.push("CREATE INDEX IF NOT EXISTS idx_catalog_prices_region ON catalog_plan_prices(region_code);");
lines.push("");

let totalPlans = 0;
let totalPrices = 0;

for (const svc of seed.services) {
  if (!svc.slug || seenSlugs.has(svc.slug)) {
    throw new Error(`Duplicate or missing service slug: ${svc.slug}`);
  }
  seenSlugs.add(svc.slug);

  if (!svc.domain || !svc.name || !svc.category) {
    throw new Error(`Service ${svc.slug} missing required name/domain/category`);
  }

  const logoUrl = svc.logoUrl || faviconUrl(svc.domain);
  const websiteUrl = svc.websiteUrl || `https://${svc.domain}`;
  const iconKey = svc.iconKey || "custom";
  const iconBg = svc.iconBg || "#18181B";
  const defaultCurrency = (svc.defaultCurrency || "USD").toUpperCase();
  const popularity = svc.popularity ?? 50;
  const aliases = JSON.stringify(Array.isArray(svc.aliases) ? svc.aliases : []);
  const description = svc.description || "";
  const updatedAt = svc.updatedAt || verifiedAt;

  const hasRegional = svc.plans.some((p) => {
    const regions = new Set((p.prices || []).map((pr) => pr.region));
    return regions.size > 1;
  }) ? 1 : 0;

  lines.push(
    `INSERT INTO catalog_services (slug, name, icon_key, icon_bg, domain, logo_url, website_url, category, description, default_currency, popularity, aliases_json, has_regional_pricing, updated_at) VALUES (${sqlStr(svc.slug)}, ${sqlStr(svc.name)}, ${sqlStr(iconKey)}, ${sqlStr(iconBg)}, ${sqlStr(svc.domain)}, ${sqlStr(logoUrl)}, ${sqlStr(websiteUrl)}, ${sqlStr(svc.category)}, ${sqlStr(description)}, ${sqlStr(defaultCurrency)}, ${sqlInt(popularity)}, ${sqlStr(aliases)}, ${sqlInt(hasRegional)}, ${sqlStr(updatedAt)}) ON CONFLICT(slug) DO UPDATE SET name=excluded.name, icon_key=excluded.icon_key, icon_bg=excluded.icon_bg, domain=excluded.domain, logo_url=excluded.logo_url, website_url=excluded.website_url, category=excluded.category, description=excluded.description, default_currency=excluded.default_currency, popularity=excluded.popularity, aliases_json=excluded.aliases_json, has_regional_pricing=excluded.has_regional_pricing, updated_at=excluded.updated_at;`,
  );

  for (let i = 0; i < svc.plans.length; i++) {
    const plan = svc.plans[i];
    const planId = `${svc.slug}:${plan.id}`;
    if (seenPlanIds.has(planId)) {
      throw new Error(`Duplicate plan ID: ${planId}`);
    }
    seenPlanIds.add(planId);

    if (!VALID_CYCLES.has(plan.cycle)) {
      throw new Error(`Invalid cycle "${plan.cycle}" on plan ${planId}`);
    }
    totalPlans++;

    lines.push(
      `INSERT INTO catalog_plans (id, service_slug, name, billing_cycle, interval_days, is_popular, features_short, sort_order) VALUES (${sqlStr(planId)}, ${sqlStr(svc.slug)}, ${sqlStr(plan.name)}, ${sqlStr(plan.cycle)}, ${sqlInt(plan.intervalDays ?? null)}, ${sqlInt(plan.popular ? 1 : 0)}, ${sqlStr(plan.features || "")}, ${sqlInt(i)}) ON CONFLICT(id) DO UPDATE SET name=excluded.name, billing_cycle=excluded.billing_cycle, interval_days=excluded.interval_days, is_popular=excluded.is_popular, features_short=excluded.features_short, sort_order=excluded.sort_order;`,
    );

    const seenRegions = new Set();
    for (const pr of plan.prices || []) {
      const region = String(pr.region).toUpperCase();
      if (seenRegions.has(region)) {
        throw new Error(`Duplicate region ${region} on plan ${planId}`);
      }
      seenRegions.add(region);
      totalPrices++;

      lines.push(
        `INSERT INTO catalog_plan_prices (plan_id, region_code, currency, amount, price_note, verified_at) VALUES (${sqlStr(planId)}, ${sqlStr(region)}, ${sqlStr(String(pr.currency).toUpperCase())}, ${sqlNum(pr.amount)}, ${sqlStr(pr.note || "")}, ${sqlStr(pr.verifiedAt || verifiedAt)}) ON CONFLICT(plan_id, region_code) DO UPDATE SET currency=excluded.currency, amount=excluded.amount, price_note=excluded.price_note, verified_at=excluded.verified_at;`,
      );
    }
  }
  lines.push("");
}

fs.writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");
console.log(`Generated ${outPath}`);
console.log(`Services: ${seenSlugs.size}, Plans: ${totalPlans}, Regional price rows: ${totalPrices}`);
