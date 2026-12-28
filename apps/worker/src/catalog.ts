import { resolvePlanPrice, type BillingCycle, type CatalogPlan, type CatalogPlanPrice, type CatalogService } from "@cadence/shared";
import { apiError, json } from "./http.ts";
import type { Env } from "./types.ts";

interface ServiceRow {
  slug: string;
  name: string;
  icon_key: string;
  icon_bg: string;
  domain: string;
  logo_url: string;
  website_url: string;
  category: string;
  description: string;
  default_currency: string;
  popularity: number;
  aliases_json: string;
  has_regional_pricing: number;
  updated_at: string;
}

interface PlanRow {
  id: string;
  service_slug: string;
  name: string;
  billing_cycle: string;
  interval_days: number | null;
  is_popular: number;
  features_short: string;
  sort_order: number;
}

interface PriceRow {
  plan_id: string;
  region_code: string;
  currency: string;
  amount: number;
  price_note: string;
  verified_at: string;
}

function hydrateServices(
  serviceRows: ServiceRow[],
  planRows: PlanRow[],
  priceRows: PriceRow[],
  preferredRegion?: string | null,
  preferredCurrency?: string | null,
): CatalogService[] {
  const pricesByPlan = new Map<string, CatalogPlanPrice[]>();
  for (const row of priceRows) {
    const list = pricesByPlan.get(row.plan_id) ?? [];
    list.push({
      regionCode: row.region_code,
      currency: row.currency,
      amount: row.amount,
      priceNote: row.price_note,
      verifiedAt: row.verified_at,
    });
    pricesByPlan.set(row.plan_id, list);
  }

  const plansByService = new Map<string, CatalogPlan[]>();
  for (const row of planRows) {
    const prices = pricesByPlan.get(row.id) ?? [];
    const list = plansByService.get(row.service_slug) ?? [];
    list.push({
      id: row.id,
      serviceSlug: row.service_slug,
      name: row.name,
      billingCycle: row.billing_cycle as BillingCycle,
      intervalDays: row.interval_days,
      isPopular: row.is_popular === 1,
      featuresShort: row.features_short,
      sortOrder: row.sort_order,
      prices,
      resolvedPrice: resolvePlanPrice(prices, preferredRegion, preferredCurrency),
    });
    plansByService.set(row.service_slug, list);
  }

  return serviceRows.map((row) => {
    let aliases: string[] = [];
    try {
      const parsed = JSON.parse(row.aliases_json);
      if (Array.isArray(parsed)) aliases = parsed.filter((x): x is string => typeof x === "string");
    } catch {
      aliases = [];
    }
    return {
      slug: row.slug,
      name: row.name,
      iconKey: row.icon_key,
      iconBg: row.icon_bg,
      domain: row.domain,
      logoUrl: row.logo_url,
      websiteUrl: row.website_url,
      category: row.category,
      description: row.description,
      defaultCurrency: row.default_currency,
      popularity: row.popularity,
      aliases,
      hasRegionalPricing: row.has_regional_pricing === 1,
      updatedAt: row.updated_at,
      plans: plansByService.get(row.slug) ?? [],
    };
  });
}

export async function handleListCatalog(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const category = (url.searchParams.get("category") ?? "").trim();
  const region = (url.searchParams.get("region") ?? "").trim().toUpperCase() || null;
  const currency = (url.searchParams.get("currency") ?? "").trim().toUpperCase() || null;
  const limitRaw = Number(url.searchParams.get("limit") ?? "100");
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(200, Math.round(limitRaw))) : 100;

  const where: string[] = [];
  const binds: unknown[] = [];

  if (category && category.toLowerCase() !== "all") {
    where.push("category = ?");
    binds.push(category);
  }
  if (query) {
    const like = `%${query}%`;
    where.push("(LOWER(name) LIKE ? OR LOWER(slug) LIKE ? OR LOWER(category) LIKE ? OR LOWER(aliases_json) LIKE ? OR LOWER(description) LIKE ?)");
    binds.push(like, like, like, like, like);
  }

  const sql = `SELECT * FROM catalog_services ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY popularity DESC, name ASC LIMIT ?`;
  const [servicesRes, categoriesRes] = await Promise.all([
    env.DB.prepare(sql).bind(...binds, limit).all<ServiceRow>(),
    env.DB.prepare(`SELECT DISTINCT category FROM catalog_services ORDER BY category ASC`).all<{ category: string }>(),
  ]);

  const serviceRows = servicesRes.results ?? [];
  const categories = (categoriesRes.results ?? []).map((r) => r.category);

  let planRows: PlanRow[] = [];
  let priceRows: PriceRow[] = [];

  if (serviceRows.length > 0) {
    const placeholders = serviceRows.map(() => "?").join(",");
    const slugs = serviceRows.map((s) => s.slug);

    const plansRes = await env.DB.prepare(
      `SELECT * FROM catalog_plans WHERE service_slug IN (${placeholders}) ORDER BY sort_order ASC`,
    )
      .bind(...slugs)
      .all<PlanRow>();
    planRows = plansRes.results ?? [];

    if (planRows.length > 0) {
      // Batch in chunks of 80 to stay comfortably under D1's bind-parameter limit
      const chunkSize = 80;
      const chunks: Promise<D1Result<PriceRow>>[] = [];
      for (let i = 0; i < planRows.length; i += chunkSize) {
        const slice = planRows.slice(i, i + chunkSize).map((p) => p.id);
        const ph = slice.map(() => "?").join(",");
        chunks.push(
          env.DB.prepare(`SELECT * FROM catalog_plan_prices WHERE plan_id IN (${ph}) ORDER BY region_code ASC`)
            .bind(...slice)
            .all<PriceRow>(),
        );
      }
      const results = await Promise.all(chunks);
      priceRows = results.flatMap((r) => r.results ?? []);
    }
  }

  const services = hydrateServices(serviceRows, planRows, priceRows, region, currency);
  const updatedAt = serviceRows.reduce((latest, s) => (s.updated_at > latest ? s.updated_at : latest), "");

  return json(
    {
      region: region ?? "",
      currency: currency ?? "USD",
      categories,
      updatedAt: updatedAt || new Date().toISOString().slice(0, 10),
      services,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    },
    request,
    env,
  );
}

export async function handleGetCatalogService(request: Request, env: Env, slug: string): Promise<Response> {
  const url = new URL(request.url);
  const region = (url.searchParams.get("region") ?? "").trim().toUpperCase() || null;
  const currency = (url.searchParams.get("currency") ?? "").trim().toUpperCase() || null;

  const serviceRow = await env.DB.prepare(`SELECT * FROM catalog_services WHERE slug = ?`).bind(slug).first<ServiceRow>();
  if (!serviceRow) {
    return apiError(404, "Catalog service not found", "not_found", request, env);
  }

  const plansRes = await env.DB.prepare(
    `SELECT * FROM catalog_plans WHERE service_slug = ? ORDER BY sort_order ASC`,
  )
    .bind(slug)
    .all<PlanRow>();
  const planRows = plansRes.results ?? [];

  let priceRows: PriceRow[] = [];
  if (planRows.length > 0) {
    const ids = planRows.map((p) => p.id);
    const ph = ids.map(() => "?").join(",");
    const pricesRes = await env.DB.prepare(
      `SELECT * FROM catalog_plan_prices WHERE plan_id IN (${ph}) ORDER BY region_code ASC`,
    )
      .bind(...ids)
      .all<PriceRow>();
    priceRows = pricesRes.results ?? [];
  }

  const [service] = hydrateServices([serviceRow], planRows, priceRows, region, currency);
  return json(
    { service },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    },
    request,
    env,
  );
}
