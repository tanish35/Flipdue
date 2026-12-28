import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import {
  computeMonthlyForecast,
  convertCurrency,
  cycleShortLabel,
  daysInMonth,
  formatDateParts,
  formatMoney,
  formatMonthYear,
  monthlyEquivalent,
  occurrencesInRange,
  type ExchangeRatesPayload,
  type StatsSummary,
  type Subscription,
} from "@cadence/shared";
import { PersonTotals } from "./household";
import { useTheme } from "../lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "../theme";
import { MonthRuler } from "./MonthRuler";
import { RECEIPT_FONT, Receipt } from "./Receipt";
import { Money, PillButton, SectionTitle, TextAction } from "./ui";

interface StatsViewProps {
  stats: StatsSummary;
  subscriptions: Subscription[];
  viewYear: number;
  viewMonth: number;
  today: string;
  rates: ExchangeRatesPayload | null;
  onEditSubscription: (sub: Subscription) => void;
  onOpenSettings: () => void;
}

const BAR_AREA = 116;
const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export function StatsView({
  stats,
  subscriptions,
  viewYear,
  viewMonth,
  today,
  rates,
  onEditSubscription,
  onOpenSettings,
}: StatsViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const isWide = width >= 920;
  const currency = stats.baseCurrency;
  const [yearly, setYearly] = useState(false);
  const [groupBy, setGroupBy] = useState<"category" | "paymentMethod">("category");
  const [monthIndex, setMonthIndex] = useState(0);

  const occurrences = useMemo(
    () =>
      occurrencesInRange(
        subscriptions,
        formatDateParts(viewYear, viewMonth, 1),
        formatDateParts(viewYear, viewMonth, daysInMonth(viewYear, viewMonth)),
        today,
        currency,
        rates,
      ),
    [subscriptions, viewYear, viewMonth, today, currency, rates],
  );
  const paid = occurrences.filter((o) => o.isPaid).length;

  const forecast = useMemo(
    () => computeMonthlyForecast(subscriptions, viewYear, viewMonth, 12, today, currency, rates),
    [subscriptions, viewYear, viewMonth, today, currency, rates],
  );
  const highest = forecast.reduce((a, b) => (b.total > a.total ? b : a), forecast[0]!);
  const lowest = forecast.reduce((a, b) => (b.total < a.total ? b : a), forecast[0]!);
  const focused = forecast[monthIndex] ?? forecast[0]!;

  const lines = useMemo(() => {
    const groups = new Map<string, { total: number; items: Array<{ sub: Subscription; monthly: number }> }>();
    for (const sub of subscriptions) {
      if (sub.status !== "active" && sub.status !== "trial") continue;
      const monthly = convertCurrency(
        monthlyEquivalent(sub.price, sub.billingCycle, sub.intervalDays),
        sub.currency,
        currency,
        rates,
      );
      const key = sub[groupBy] || "Other";
      const group = groups.get(key) ?? { total: 0, items: [] };
      group.total += monthly;
      group.items.push({ sub, monthly });
      groups.set(key, group);
    }
    return [...groups.entries()]
      .map(([name, group]) => ({ name, ...group, items: group.items.sort((a, b) => b.monthly - a.monthly) }))
      .sort((a, b) => b.total - a.total);
  }, [subscriptions, groupBy, currency, rates]);

  const running = stats.activeCount + stats.trialCount;
  const { monthName } = formatMonthYear(viewYear, viewMonth);

  if (running === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Nothing to add up yet</Text>
        <Text style={styles.emptyText}>Add a subscription and its costs will show here, month by month.</Text>
      </View>
    );
  }

  const budget = stats.monthlyBudget && stats.monthlyBudget > 0 ? stats.monthlyBudget : null;
  const spare = budget ? budget - stats.monthlyNormalized : 0;

  return (
    <View style={[styles.page, isWide && styles.pageWide]}>
      <View style={[styles.column, isWide && { flex: 1 }]}>
        <View style={styles.hero}>
          <Money
            amount={yearly ? stats.yearlyNormalized : stats.monthlyNormalized}
            currency={currency}
            style={styles.heroAmount}
          />
          <View style={styles.heroLine}>
            <Text style={styles.heroText}>for {plural(running, "subscription")}</Text>
            <PillButton
              label={yearly ? "A year" : "A month"}
              chevron
              onPress={() => setYearly(!yearly)}
              accessibilityLabel={`Showing cost per ${yearly ? "year" : "month"}. Switch to per ${yearly ? "month" : "year"}`}
            />
          </View>
        </View>

        <View style={styles.budget}>
          {budget ? (
            <>
              <View style={styles.budgetTrack}>
                <View
                  style={[
                    styles.budgetFill,
                    { width: `${Math.min(100, (stats.monthlyNormalized / budget) * 100)}%` },
                    spare < 0 && { backgroundColor: colors.dangerRed },
                  ]}
                />
              </View>
              <View style={styles.budgetText}>
                <Text style={[styles.caption, TABULAR_NUMS, spare < 0 && { color: colors.dangerRed }]}>
                  {formatMoney(Math.abs(spare), currency)} {spare < 0 ? "over" : "to spare"}
                </Text>
                <Text style={[styles.caption, TABULAR_NUMS]}>
                  {formatMoney(budget, currency, { compact: true })} budget
                </Text>
              </View>
            </>
          ) : (
            <View style={{ alignItems: "center" }}>
              <TextAction label="Set a monthly budget" onPress={onOpenSettings} />
            </View>
          )}
        </View>

        <View style={styles.section}>
          <SectionTitle>{monthName}</SectionTitle>
          <Text style={[styles.caption, TABULAR_NUMS]}>
            {occurrences.length === 0
              ? "No renewals this month."
              : `${paid} paid, ${occurrences.length - paid} to go. ${formatMoney(stats.remainingThisMonth, currency)} left of ${formatMoney(stats.totalThisMonth, currency)}.`}
          </Text>
          <View style={{ marginTop: 18 }}>
            <MonthRuler
              year={viewYear}
              month={viewMonth}
              today={today}
              occurrences={occurrences}
              onSelect={onEditSubscription}
            />
          </View>
        </View>

        <View style={styles.section}>
          <SectionTitle>The year ahead</SectionTitle>
          <Text style={styles.caption}>
            {highest.total - lowest.total < 0.01
              ? "Every month costs the same."
              : `${formatMonthYear(highest.year, highest.month).monthName} is the most expensive, at ${formatMoney(highest.total, currency)}.`}
          </Text>
          <View style={styles.bars}>
            {forecast.map((point, index) => {
              const selected = index === monthIndex;
              const height = highest.total > 0 ? Math.max(4, (point.total / highest.total) * BAR_AREA) : 4;
              return (
                <Pressable
                  key={point.fullLabel}
                  onPress={() => setMonthIndex(index)}
                  onHoverIn={() => setMonthIndex(index)}
                  accessibilityRole="button"
                  accessibilityLabel={`${point.fullLabel}, ${formatMoney(point.total, currency)}`}
                  style={styles.barColumn}
                >
                  <View style={[styles.bar, { height }, selected && styles.barOn]} />
                  <Text style={[styles.barLabel, selected && styles.barLabelOn]}>{point.label[0]}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.barFoot}>
            <Text style={styles.barMonth}>
              {formatMonthYear(focused.year, focused.month).monthName}
              <Text style={styles.barYear}> {focused.year}</Text>
            </Text>
            <Text style={styles.caption}>{plural(focused.count, "payment")}</Text>
            <Money amount={focused.total} currency={currency} style={styles.barTotal} />
          </View>
        </View>
      </View>

      <View style={[styles.column, isWide ? { width: 370 } : styles.section]}>
        <View style={{ marginBottom: 16 }}>
          <SectionTitle
            action={
              <PillButton
                label={groupBy === "category" ? "By category" : "By payment"}
                chevron
                onPress={() => setGroupBy(groupBy === "category" ? "paymentMethod" : "category")}
              />
            }
          >
            Where it goes
          </SectionTitle>
        </View>
        <Receipt>
          {lines.map((group) => (
            <View key={group.name} style={styles.group}>
              <View style={styles.line}>
                <Text style={[styles.mono, styles.monoStrong]}>{group.name}</Text>
                <View style={{ flex: 1 }} />
                <Text style={[styles.mono, styles.monoStrong]}>{formatMoney(group.total, currency)}</Text>
              </View>
              {group.items.map(({ sub, monthly }) => (
                <Pressable
                  key={sub.id}
                  onPress={() => onEditSubscription(sub)}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${sub.name}`}
                  style={({ pressed }) => [styles.line, pressed && { opacity: 0.5 }]}
                >
                  <Text style={styles.mono} numberOfLines={1}>
                    {sub.name}
                    {sub.status === "trial" ? " (trial)" : ""}
                    {sub.billingCycle !== "monthly" ? (
                      <Text style={styles.monoFaint}>
                        {" "}
                        {formatMoney(sub.price, sub.currency, { compact: true })}
                        {cycleShortLabel(sub.billingCycle, sub.intervalDays)}
                      </Text>
                    ) : null}
                  </Text>
                  <View style={styles.leader} />
                  <Text style={styles.mono}>{formatMoney(monthly, currency)}</Text>
                </Pressable>
              ))}
            </View>
          ))}

          <View style={styles.tear} />
          <View style={styles.line}>
            <Text style={styles.monoTotal}>Each month</Text>
            <View style={{ flex: 1 }} />
            <Text style={styles.monoTotal}>{formatMoney(stats.monthlyNormalized, currency)}</Text>
          </View>
          <View style={styles.line}>
            <Text style={styles.mono}>Each day</Text>
            <View style={styles.leader} />
            <Text style={styles.mono}>{formatMoney(stats.yearlyNormalized / 365, currency)}</Text>
          </View>
          <View style={styles.line}>
            <Text style={styles.mono}>Each year</Text>
            <View style={styles.leader} />
            <Text style={styles.mono}>{formatMoney(stats.yearlyNormalized, currency)}</Text>
          </View>
          {stats.pausedMonthlySavings > 0 ? (
            <View style={styles.line}>
              <Text style={[styles.mono, { color: colors.savedGreen }]}>Saved by pausing</Text>
              <View style={styles.leader} />
              <Text style={[styles.mono, { color: colors.savedGreen }]}>
                {formatMoney(stats.pausedMonthlySavings, currency)}
              </Text>
            </View>
          ) : null}
        </Receipt>
        <PersonTotals subscriptions={subscriptions} currency={currency} rates={rates} />
      </View>
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    page: { width: "100%" },
    pageWide: { flexDirection: "row", alignItems: "flex-start", gap: 72 },
    column: { width: "100%" },
    section: { marginTop: 46 },
    hero: { alignItems: "center" },
    heroAmount: { fontSize: 46, lineHeight: 56, fontWeight: "600", letterSpacing: -1 },
    heroLine: { marginTop: 4, flexDirection: "row", alignItems: "center", gap: 8 },
    heroText: { fontSize: 14.5, color: COLORS.textSecondary },
    budget: { marginTop: 26 },
    budgetTrack: { height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: COLORS.pillBg },
    budgetFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.text },
    budgetText: { marginTop: 8, flexDirection: "row", justifyContent: "space-between" },
    caption: { fontSize: 13.5, lineHeight: 19, color: COLORS.textSecondary },
    bars: { marginTop: 20, height: BAR_AREA + 24, flexDirection: "row", alignItems: "flex-end" },
    barColumn: { flex: 1, height: "100%", alignItems: "center", justifyContent: "flex-end" },
    bar: { width: "62%", maxWidth: 22, borderRadius: 5, backgroundColor: COLORS.borderStrong },
    barOn: { backgroundColor: COLORS.text },
    barLabel: { marginTop: 7, height: 17, fontSize: 12, color: COLORS.textMuted },
    barLabelOn: { fontWeight: "600", color: COLORS.text },
    barFoot: {
      marginTop: 10,
      paddingTop: 13,
      borderTopWidth: 1,
      borderTopColor: COLORS.divider,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    barMonth: { flex: 1, fontSize: 16, fontWeight: "600", color: COLORS.text, letterSpacing: -0.2 },
    barYear: { fontWeight: "400", color: COLORS.textMuted },
    barTotal: { fontSize: 16.5, fontWeight: "600" },
    group: { marginBottom: 16 },
    line: { minHeight: 26, flexDirection: "row", alignItems: "center", gap: 8 },
    leader: {
      flex: 1,
      minWidth: 12,
      height: 1,
      marginTop: 6,
      borderBottomWidth: 1,
      borderStyle: "dotted",
      borderColor: COLORS.borderStrong,
    },
    mono: { flexShrink: 1, fontFamily: RECEIPT_FONT, fontSize: 13, color: COLORS.textSecondary },
    monoStrong: { fontWeight: "600", color: COLORS.text },
    monoFaint: { color: COLORS.textMuted },
    monoTotal: { fontFamily: RECEIPT_FONT, fontSize: 16, fontWeight: "600", color: COLORS.text, marginVertical: 5 },
    tear: { marginBottom: 12, borderBottomWidth: 1, borderStyle: "dashed", borderColor: COLORS.borderStrong },
    empty: { paddingTop: 90, alignItems: "center" },
    emptyTitle: { fontSize: 18.5, fontWeight: "600", color: COLORS.text, letterSpacing: -0.3 },
    emptyText: { marginTop: 6, maxWidth: 260, textAlign: "center", fontSize: 14.5, lineHeight: 21, color: COLORS.textSecondary },
  });
