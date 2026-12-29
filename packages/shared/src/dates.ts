import { convertCurrency, monthlyEquivalent, yearlyEquivalent } from "./currency.ts";
import type {
  BillingCycle,
  CalendarOccurrence,
  ExchangeRatesPayload,
  GroupedDayRenewals,
  StatsSummary,
  Subscription,
  UpcomingSortMode,
} from "./types.ts";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDateString(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

export function parseDate(dateStr: string): { year: number; month: number; day: number } {
  const match = DATE_RE.exec(dateStr);
  if (!match) throw new Error(`Invalid date string: ${dateStr}`);
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function formatDateParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function todayInTimezone(timezone: string, now: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.formatToParts(now);
    const y = parts.find((p) => p.type === "year")?.value ?? String(now.getUTCFullYear());
    const m = parts.find((p) => p.type === "month")?.value ?? String(now.getUTCMonth() + 1).padStart(2, "0");
    const d = parts.find((p) => p.type === "day")?.value ?? String(now.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function currentTimeInTimezone(timezone: string, now: Date = new Date()): { date: string; hour: number; minute: number } {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const y = parts.find((p) => p.type === "year")?.value ?? "2026";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const d = parts.find((p) => p.type === "day")?.value ?? "01";
    const hRaw = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
    const hour = hRaw === 24 ? 0 : hRaw;
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
    return { date: `${y}-${m}-${d}`, hour, minute };
  } catch {
    return {
      date: now.toISOString().slice(0, 10),
      hour: now.getUTCHours(),
      minute: now.getUTCMinutes(),
    };
  }
}

export function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseDate(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return formatDateParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const a = parseDate(fromDateStr);
  const b = parseDate(toDateStr);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86_400_000);
}

export function stepRenewalDate(
  dateStr: string,
  cycle: BillingCycle,
  steps: number,
  intervalDays?: number | null,
  anchorDay?: number | null,
): string {
  if (steps === 0) return dateStr;
  const { year, month, day } = parseDate(dateStr);
  if (cycle === "weekly") return addDays(dateStr, 7 * steps);
  if (cycle === "biweekly") return addDays(dateStr, 14 * steps);
  if (cycle === "custom") return addDays(dateStr, Math.max(1, intervalDays ?? 30) * steps);

  const monthsDelta =
    cycle === "monthly" ? steps : cycle === "quarterly" ? 3 * steps : cycle === "semiannual" ? 6 * steps : 12 * steps;
  const totalMonths = year * 12 + (month - 1) + monthsDelta;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  const desiredDay = anchorDay ?? day;
  const clampedDay = Math.min(desiredDay, daysInMonth(nextYear, nextMonth));
  return formatDateParts(nextYear, nextMonth, clampedDay);
}

export function advanceDateToOnOrAfter(
  dateStr: string,
  targetDateStr: string,
  cycle: BillingCycle,
  intervalDays?: number | null,
  anchorDay?: number | null,
): string {
  let cursor = dateStr;
  const anchor = anchorDay ?? parseDate(dateStr).day;
  let guard = 0;
  while (cursor < targetDateStr && guard < 1000) {
    cursor = stepRenewalDate(cursor, cycle, 1, intervalDays, anchor);
    guard += 1;
  }
  return cursor;
}

export function monthGridDays(year: number, month: number): Array<{ date: string; day: number; inMonth: boolean }> {
  // Monday-first grid matching the video (Mon Tue Wed Thu Fri Sat Sun)
  const firstDayUtc = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const mondayOffset = (firstDayUtc + 6) % 7; // Mon=0 ... Sun=6
  const startDate = addDays(formatDateParts(year, month, 1), -mondayOffset);
  const totalDaysInMonth = daysInMonth(year, month);
  const rows = Math.ceil((mondayOffset + totalDaysInMonth) / 7);
  const totalCells = rows * 7;

  const cells: Array<{ date: string; day: number; inMonth: boolean }> = [];
  for (let i = 0; i < totalCells; i += 1) {
    const date = addDays(startDate, i);
    const parsed = parseDate(date);
    cells.push({
      date,
      day: parsed.day,
      inMonth: parsed.year === year && parsed.month === month,
    });
  }
  return cells;
}

export function occurrencesInRange(
  subscriptions: Subscription[],
  startDate: string,
  endDate: string,
  today: string,
  baseCurrency: string,
  rates?: ExchangeRatesPayload | null,
): CalendarOccurrence[] {
  const results: CalendarOccurrence[] = [];

  for (const sub of subscriptions) {
    // Paused and canceled subscriptions keep past renewals before their effective date
    // visible in calendar history and spent totals, while hiding future charges.
    let cutoff: string | null = null;
    if (sub.status === "paused") {
      if (!sub.pausedAt || !isValidDateString(sub.pausedAt)) continue;
      cutoff = sub.pausedAt;
    } else if (sub.status === "canceled") {
      if (!sub.canceledAt || !isValidDateString(sub.canceledAt)) continue;
      cutoff = sub.canceledAt;
    }
    if (!isValidDateString(sub.nextRenewalDate)) continue;

    const anchor = sub.anchorDay ?? parseDate(sub.nextRenewalDate).day;
    const convertedPrice = convertCurrency(sub.price, sub.currency, baseCurrency, rates);

    // Step backward up to startDate (so earlier renewals in the visible month appear as paid!)
    let cursor = sub.nextRenewalDate;
    let guard = 0;
    // Nothing is charged before a free trial ends.
    while (sub.status !== "trial" && cursor > startDate && guard < 200) {
      const prev = stepRenewalDate(cursor, sub.billingCycle, -1, sub.intervalDays, anchor);
      // Do not project before subscription creation date unless user explicitly set an older date
      if (prev < startDate) break;
      cursor = prev;
      guard += 1;
    }

    // Step forward while cursor <= endDate
    guard = 0;
    while (cursor < startDate && guard < 1000) {
      cursor = stepRenewalDate(cursor, sub.billingCycle, 1, sub.intervalDays, anchor);
      guard += 1;
    }

    guard = 0;
    while (cursor <= endDate && guard < 120) {
      if (cutoff !== null && cursor >= cutoff) break;
      const isPaid =
        cutoff !== null || cursor < today || (sub.lastPaidDate !== null && cursor <= sub.lastPaidDate);
      results.push({
        date: cursor,
        subscription: sub,
        isPaid,
        convertedPrice,
      });
      cursor = stepRenewalDate(cursor, sub.billingCycle, 1, sub.intervalDays, anchor);
      guard += 1;
    }
  }

  return results.sort((a, b) => a.date.localeCompare(b.date) || b.convertedPrice - a.convertedPrice);
}

export function groupOccurrencesByDate(occurrences: CalendarOccurrence[]): GroupedDayRenewals[] {
  const map = new Map<string, CalendarOccurrence[]>();
  for (const occ of occurrences) {
    const existing = map.get(occ.date);
    if (existing) existing.push(occ);
    else map.set(occ.date, [occ]);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => {
      const sorted = [...items].sort((a, b) => a.convertedPrice - b.convertedPrice);
      const total = sorted.reduce((sum, item) => sum + item.convertedPrice, 0);
      const hasUnpaid = sorted.some((item) => !item.isPaid);
      return {
        date,
        items: sorted,
        total,
        hasUnpaid,
        allPaid: !hasUnpaid,
      };
    });
}

export function sortUpcomingGroups(groups: GroupedDayRenewals[], mode: UpcomingSortMode): GroupedDayRenewals[] {
  const copy = [...groups];
  if (mode === "price") {
    return copy.sort((a, b) => b.total - a.total || a.date.localeCompare(b.date));
  }
  if (mode === "name") {
    return copy.sort((a, b) => {
      const nameA = a.items[0]?.subscription.name ?? "";
      const nameB = b.items[0]?.subscription.name ?? "";
      return nameA.localeCompare(nameB);
    });
  }
  return copy.sort((a, b) => a.date.localeCompare(b.date));
}

export function upcomingCancellations(subscriptions: Subscription[], today: string): Subscription[] {
  return subscriptions
    .filter(
      (sub) =>
        (sub.status === "active" || sub.status === "trial") &&
        sub.cancellationDate !== null &&
        isValidDateString(sub.cancellationDate) &&
        sub.cancellationDate >= today,
    )
    .sort((a, b) => (a.cancellationDate ?? "").localeCompare(b.cancellationDate ?? "") || a.name.localeCompare(b.name));
}

export function cancellationAlertDate(cancellationDate: string, daysBefore: number): string {
  return addDays(cancellationDate, -Math.max(0, daysBefore));
}

export function computeStats(
  subscriptions: Subscription[],
  year: number,
  month: number,
  today: string,
  baseCurrency: string,
  monthlyBudget: number | null,
  rates?: ExchangeRatesPayload | null,
): StatsSummary {
  const monthStart = formatDateParts(year, month, 1);
  const monthEnd = formatDateParts(year, month, daysInMonth(year, month));
  const monthOccs = occurrencesInRange(subscriptions, monthStart, monthEnd, today, baseCurrency, rates);

  let remainingThisMonth = 0;
  let spentThisMonth = 0;
  for (const occ of monthOccs) {
    if (occ.isPaid) spentThisMonth += occ.convertedPrice;
    else remainingThisMonth += occ.convertedPrice;
  }

  let monthlyNormalized = 0;
  let yearlyNormalized = 0;
  let pausedMonthlySavings = 0;
  let activeCount = 0;
  let trialCount = 0;
  let pausedCount = 0;
  let canceledCount = 0;

  const categoryMap = new Map<string, { amount: number; count: number }>();
  const methodMap = new Map<string, { amount: number; count: number }>();

  for (const sub of subscriptions) {
    const monthly = convertCurrency(
      monthlyEquivalent(sub.price, sub.billingCycle, sub.intervalDays),
      sub.currency,
      baseCurrency,
      rates,
    );
    const yearly = convertCurrency(
      yearlyEquivalent(sub.price, sub.billingCycle, sub.intervalDays),
      sub.currency,
      baseCurrency,
      rates,
    );

    if (sub.status === "active") {
      activeCount += 1;
      monthlyNormalized += monthly;
      yearlyNormalized += yearly;
    } else if (sub.status === "trial") {
      trialCount += 1;
      monthlyNormalized += monthly;
      yearlyNormalized += yearly;
    } else if (sub.status === "paused") {
      pausedCount += 1;
      pausedMonthlySavings += monthly;
    } else {
      canceledCount += 1;
    }

    if (sub.status === "active" || sub.status === "trial") {
      const cat = sub.category || "Other";
      const prevCat = categoryMap.get(cat) ?? { amount: 0, count: 0 };
      categoryMap.set(cat, { amount: prevCat.amount + monthly, count: prevCat.count + 1 });

      const meth = sub.paymentMethod || "Unspecified";
      const prevMeth = methodMap.get(meth) ?? { amount: 0, count: 0 };
      methodMap.set(meth, { amount: prevMeth.amount + monthly, count: prevMeth.count + 1 });
    }
  }

  const byCategory = Array.from(categoryMap.entries())
    .map(([category, v]) => ({
      category,
      monthlyAmount: v.amount,
      count: v.count,
      share: monthlyNormalized > 0 ? (v.amount / monthlyNormalized) * 100 : 0,
    }))
    .sort((a, b) => b.monthlyAmount - a.monthlyAmount);

  const byPaymentMethod = Array.from(methodMap.entries())
    .map(([method, v]) => ({
      method,
      monthlyAmount: v.amount,
      count: v.count,
      share: monthlyNormalized > 0 ? (v.amount / monthlyNormalized) * 100 : 0,
    }))
    .sort((a, b) => b.monthlyAmount - a.monthlyAmount);

  const budgetUsedPercent =
    monthlyBudget && monthlyBudget > 0 ? Math.min(999, (monthlyNormalized / monthlyBudget) * 100) : null;

  return {
    baseCurrency,
    remainingThisMonth,
    spentThisMonth,
    totalThisMonth: remainingThisMonth + spentThisMonth,
    monthlyNormalized,
    yearlyNormalized,
    monthlyBudget,
    budgetUsedPercent,
    pausedMonthlySavings,
    activeCount,
    trialCount,
    pausedCount,
    canceledCount,
    byCategory,
    byPaymentMethod,
  };
}

export function formatRelativeDay(dateStr: string, today: string): string {
  const delta = diffDays(today, dateStr);
  const { year, month, day } = parseDate(dateStr);
  const shortDate = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));

  if (delta === 0) return `Today, ${shortDate}`;
  if (delta === 1) return `Tomorrow, ${shortDate}`;
  if (delta === -1) return `Yesterday, ${shortDate}`;

  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
  return `${weekday}, ${shortDate}`;
}

export function formatMonthYear(year: number, month: number): { monthName: string; yearText: string } {
  const monthName = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
  return { monthName, yearText: String(year) };
}

export function formatLongDay(dateStr: string): string {
  const { year, month, day } = parseDate(dateStr);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export interface MonthlyForecastPoint {
  year: number;
  month: number;
  label: string; // e.g. "Dec"
  fullLabel: string; // e.g. "Dec 2026"
  total: number;
  count: number;
}

export function computeMonthlyForecast(
  subscriptions: Subscription[],
  startYear: number,
  startMonth: number,
  monthsCount: number,
  today: string,
  baseCurrency: string,
  rates?: ExchangeRatesPayload | null,
): MonthlyForecastPoint[] {
  const points: MonthlyForecastPoint[] = [];
  for (let i = 0; i < monthsCount; i += 1) {
    const totalMonths = startYear * 12 + (startMonth - 1) + i;
    const year = Math.floor(totalMonths / 12);
    const month = (totalMonths % 12) + 1;
    const mStart = formatDateParts(year, month, 1);
    const mEnd = formatDateParts(year, month, daysInMonth(year, month));
    const occs = occurrencesInRange(subscriptions, mStart, mEnd, today, baseCurrency, rates);
    const total = occs.reduce((sum, o) => sum + o.convertedPrice, 0);
    const label = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(
      new Date(Date.UTC(year, month - 1, 1)),
    );
    points.push({
      year,
      month,
      label,
      fullLabel: `${label} ${year}`,
      total,
      count: occs.length,
    });
  }
  return points;
}
