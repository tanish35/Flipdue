import { SERVICE_PRESETS } from "./catalog.ts";

export interface LogoMatch {
  name: string;
  domain: string;
}

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
// "Debrid Link" and "Debrid-Link" are the same service.
const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}+]/gu, "");

/** A site's own icon, for any domain. Google serves it without a key. */
export function faviconUrl(domain: string): string {
  return `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${domain}&size=128`;
}

/** Turns a company search response into the extra tiles shown under the built-in services. */
export function logoMatches(results: unknown, query: string): LogoMatch[] {
  const typed = query.trim().toLowerCase();
  const found: LogoMatch[] = [];
  const seen = new Set(SERVICE_PRESETS.map((p) => plain(p.name)));

  const add = (name: string, domain: string) => {
    const key = plain(name);
    if (!DOMAIN.test(domain) || seen.has(key) || found.some((m) => m.domain === domain)) return;
    seen.add(key);
    found.push({ name, domain });
  };

  if (DOMAIN.test(typed)) {
    const label = typed.split(".")[0]!;
    add(label.charAt(0).toUpperCase() + label.slice(1), typed);
  }
  for (const item of Array.isArray(results) ? results : []) {
    if (typeof item?.name === "string" && typeof item?.domain === "string") add(item.name.trim(), item.domain.toLowerCase());
  }
  return found.slice(0, 8);
}
