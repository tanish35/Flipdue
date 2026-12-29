import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Search } from "lucide-react-native";
import {
  cycleShortLabel,
  formatMonthYear,
  formatRelativeDay,
  parseDate,
  type Subscription,
} from "@cadence/shared";
import { WhoBadges } from "./household";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";
import { BrandIcon } from "./BrandIcon";
import { Choices, Field, Money, PrimaryButton, SectionTitle } from "./ui";

interface SubscriptionsListViewProps {
  subscriptions: Subscription[];
  today: string;
  onEdit: (sub: Subscription) => void;
  onAddNew: () => void;
}

type StatusFilter = "all" | "active" | "paused" | "canceled";

/** Everything you pay for, in the order it renews, with stopped ones at the end. */
export function SubscriptionsListView({ subscriptions, today, onEdit, onAddNew }: SubscriptionsListViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const counts = useMemo(() => {
    let paused = 0;
    let canceled = 0;
    for (const s of subscriptions) {
      if (s.status === "paused") paused += 1;
      else if (s.status === "canceled") canceled += 1;
    }
    return { paused, canceled, active: subscriptions.length - paused - canceled };
  }, [subscriptions]);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = subscriptions
      .filter((sub) => {
        if (statusFilter === "active" && (sub.status === "paused" || sub.status === "canceled")) return false;
        if (statusFilter === "paused" && sub.status !== "paused") return false;
        if (statusFilter === "canceled" && sub.status !== "canceled") return false;
        return !q
          ? true
          : [sub.name, sub.category, sub.paymentMethod, sub.status, ...sub.tags].some((t) =>
              t.toLowerCase().includes(q),
            );
      })
      .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));

    const thisYear = parseDate(today).year;
    const grouped = new Map<string, Subscription[]>();
    const add = (title: string, sub: Subscription) => grouped.set(title, [...(grouped.get(title) ?? []), sub]);
    for (const sub of matches) {
      if (sub.status === "paused" || sub.status === "canceled") continue;
      const { year, month } = parseDate(sub.nextRenewalDate);
      const { monthName } = formatMonthYear(year, month);
      add(year === thisYear ? monthName : `${monthName} ${year}`, sub);
    }
    for (const sub of matches) {
      if (sub.status === "paused") add("Paused", sub);
    }
    for (const sub of matches) {
      if (sub.status === "canceled") add("Canceled", sub);
    }
    return [...grouped.entries()];
  }, [subscriptions, query, today, statusFilter]);

  if (subscriptions.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No subscriptions yet</Text>
        <Text style={styles.emptyText}>Add the first one and it will appear on your calendar.</Text>
        <PrimaryButton label="Add subscription" onPress={onAddNew} style={{ marginTop: 20 }} />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View>
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name, category or tag"
          accessibilityLabel="Search subscriptions"
          style={styles.search}
        />
        <View style={styles.searchIcon} pointerEvents="none">
          <Search size={17} color={colors.textMuted} strokeWidth={2} />
        </View>
      </View>

      {counts.paused > 0 || counts.canceled > 0 ? (
        <View style={{ marginTop: 12 }}>
          <Choices<StatusFilter>
            options={[
              { value: "all", label: `All ${subscriptions.length}` },
              { value: "active", label: `Active ${counts.active}` },
              ...(counts.paused > 0 ? [{ value: "paused" as const, label: `Paused ${counts.paused}` }] : []),
              ...(counts.canceled > 0 ? [{ value: "canceled" as const, label: `Canceled ${counts.canceled}` }] : []),
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
          />
        </View>
      ) : null}

      {sections.length === 0 ? <Text style={styles.none}>Nothing matches “{query.trim()}”.</Text> : null}

      {sections.map(([title, subs]) => (
        <View key={title} style={styles.section}>
          <SectionTitle>{title}</SectionTitle>
          <View style={{ marginTop: 6 }}>
            {subs.map((sub) => {
              const stopped = sub.status === "paused" || sub.status === "canceled";
              const stoppedDetail =
                sub.status === "paused"
                  ? sub.resumeDate
                    ? `Paused · resumes ${formatRelativeDay(sub.resumeDate, today)}`
                    : sub.pausedAt
                      ? `Paused since ${formatRelativeDay(sub.pausedAt, today)}`
                      : `Paused · ${sub.category}`
                  : sub.canceledAt
                    ? `Canceled ${formatRelativeDay(sub.canceledAt, today)} · history kept`
                    : `Canceled · ${sub.category}`;
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => onEdit(sub)}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${sub.name}`}
                  style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.pillBg }]}
                >
                  <View style={stopped && { opacity: 0.45 }}>
                    <BrandIcon
                      iconKey={sub.iconKey}
                      name={sub.name}
                      bg={sub.iconBg}
                      iconUrl={sub.iconUrl}
                      size={38}
                    />
                  </View>
                  <View style={styles.text}>
                    <Text style={[styles.name, stopped && { color: colors.textMuted }]} numberOfLines={1}>
                      {sub.name}
                    </Text>
                    <Text style={styles.detail} numberOfLines={1}>
                      {stopped
                        ? stoppedDetail
                        : `${formatRelativeDay(sub.nextRenewalDate, today)}${sub.status === "trial" ? ", trial ends" : ""}${
                            sub.cancellationDate && sub.cancellationDate >= today
                              ? ` · cancel by ${formatRelativeDay(sub.cancellationDate, today)}`
                              : ""
                          }`}
                    </Text>
                  </View>
                  <WhoBadges shares={sub.shares} />
                  <View style={styles.price}>
                    <Money amount={sub.price} currency={sub.currency} style={[styles.amount, stopped && { color: colors.textMuted }]} />
                    {sub.billingCycle !== "monthly" ? (
                      <Text style={styles.detail}>{cycleShortLabel(sub.billingCycle, sub.intervalDays).replace("/", "every ")}</Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    page: { width: "100%" },
    search: { paddingLeft: 39, borderRadius: 22 },
    searchIcon: { position: "absolute", left: 14, top: 0, bottom: 0, justifyContent: "center" },
    none: { marginTop: 40, textAlign: "center", fontSize: 14.5, color: COLORS.textSecondary },
    section: { marginTop: 30 },
    row: {
      height: 61,
      marginHorizontal: -8,
      paddingHorizontal: 8,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 13,
    },
    text: { flex: 1, minWidth: 0 },
    name: { fontSize: 16.5, fontWeight: "600", color: COLORS.text, letterSpacing: -0.2 },
    detail: { marginTop: 2, fontSize: 13.5, color: COLORS.textSecondary },
    price: { alignItems: "flex-end" },
    amount: { fontSize: 16.5, fontWeight: "600" },
    empty: { paddingTop: 90, alignItems: "center" },
    emptyTitle: { fontSize: 18.5, fontWeight: "600", color: COLORS.text, letterSpacing: -0.3 },
    emptyText: { marginTop: 6, maxWidth: 260, textAlign: "center", fontSize: 14.5, lineHeight: 21, color: COLORS.textSecondary },
  });
