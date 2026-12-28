import type { SubscriptionShare } from "./types.ts";

export const MAX_MEMBERS = 10;

/** A null memberId is the account owner ("You"). No shares means you pay it all. */
type MemberId = string | null;

const hundredths = (percent: number) => Math.round(percent * 100);

export function normalizeShares(
  raw: unknown,
  memberIds: ReadonlySet<string>,
): { shares: SubscriptionShare[] } | { error: string } {
  if (!Array.isArray(raw)) return { error: "Shares must be a list" };

  const shares: SubscriptionShare[] = [];
  const seen = new Set<MemberId>();
  let total = 0;

  for (const entry of raw) {
    const memberId: unknown = entry?.memberId;
    const percent: unknown = entry?.percent;
    if (memberId !== null && (typeof memberId !== "string" || !memberIds.has(memberId))) {
      return { error: "Unknown household member" };
    }
    if (seen.has(memberId)) return { error: "Each person can only be listed once" };
    seen.add(memberId);
    if (typeof percent !== "number" || !(percent > 0) || percent > 100) {
      return { error: "Each share must be between 0 and 100%" };
    }
    if (Math.abs(percent * 100 - hundredths(percent)) > 1e-6) {
      return { error: "Shares can have at most two decimals" };
    }
    total += hundredths(percent);
    shares.push({ memberId, percent });
  }

  if (shares.length === 0) return { shares };
  if (total !== 10_000) return { error: "Shares must add up to 100%" };
  if (shares.length === 1 && shares[0]!.memberId === null) return { shares: [] };
  return { shares };
}

export function splitEqually(memberIds: MemberId[]): SubscriptionShare[] {
  const base = Math.floor(10_000 / memberIds.length);
  const leftover = 10_000 - base * memberIds.length;
  return memberIds.map((memberId, i) => ({ memberId, percent: (base + (i === 0 ? leftover : 0)) / 100 }));
}

export function percentFor(shares: SubscriptionShare[], memberId: MemberId): number {
  if (shares.length === 0) return memberId === null ? 100 : 0;
  return shares.find((s) => s.memberId === memberId)?.percent ?? 0;
}

export function removeMemberFromShares(shares: SubscriptionShare[], memberId: string): SubscriptionShare[] {
  const removed = percentFor(shares, memberId);
  if (!removed) return shares;
  const rest = shares.filter((s) => s.memberId !== memberId);
  const mine = rest.find((s) => s.memberId === null);
  const next = mine
    ? rest.map((s) => (s === mine ? { memberId: null, percent: (hundredths(s.percent) + hundredths(removed)) / 100 } : s))
    : [{ memberId: null, percent: removed }, ...rest];
  return next.length === 1 && next[0]!.memberId === null ? [] : next;
}
