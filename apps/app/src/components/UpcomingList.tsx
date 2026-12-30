import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronDown } from "lucide-react-native";
import {
  diffDays,
  formatMoney,
  formatRelativeDay,
  sortUpcomingGroups,
  type GroupedDayRenewals,
  type Subscription,
  type UpcomingSortMode,
  type VaultItem,
} from "@cadence/shared";
import { VaultRows } from "./VaultView";
import { WhoBadges } from "./household";
import { useTheme } from "../lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "../theme";
import { BrandIcon } from "./BrandIcon";
import { IconStack } from "./IconStack";
import { ConfirmText } from "./ui";

interface UpcomingListProps {
  groups: GroupedDayRenewals[];
  cancellations?: Subscription[];
  onMarkCancelled?: (id: string) => void;
  /** Documents expiring within a month. */
  expiring?: VaultItem[];
  onOpenDocument?: (item: VaultItem) => void;
  today: string;
  baseCurrency: string;
  sortMode: UpcomingSortMode;
  onChangeSort: (mode: UpcomingSortMode) => void;
  onFocusDate: (date: string) => void;
  onEditSubscription: (sub: Subscription) => void;
  onAddNew: () => void;
}

const SORT_LABELS: Record<UpcomingSortMode, string> = {
  date: "By date",
  price: "By price",
  name: "By name",
};

const SORT_ORDER: UpcomingSortMode[] = ["date", "price", "name"];

export function UpcomingList({
  groups,
  cancellations = [],
  expiring = [],
  onOpenDocument,
  onMarkCancelled,
  today,
  baseCurrency,
  sortMode,
  onChangeSort,
  onFocusDate,
  onEditSubscription,
  onAddNew,
}: UpcomingListProps) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const sorted = sortUpcomingGroups(groups, sortMode);

  const cycleSort = () => {
    const idx = SORT_ORDER.indexOf(sortMode);
    const next = SORT_ORDER[(idx + 1) % SORT_ORDER.length] ?? "date";
    onChangeSort(next);
  };

  return (
    <View style={styles.container}>
      {cancellations.length > 0 ? (
        <View style={styles.cancelSection}>
          <View style={styles.header}>
            <Text style={styles.title}>Cancel soon</Text>
          </View>
          <View>
            {cancellations.map((sub) => {
              const daysLeft = sub.cancellationDate ? diffDays(today, sub.cancellationDate) : 0;
              const label =
                daysLeft <= 0
                  ? "Cancel today"
                  : daysLeft === 1
                    ? "Cancel by tomorrow"
                    : `Cancel within ${daysLeft} days`;
              return (
                <View key={`cancel-${sub.id}`} style={styles.cancelRow}>
                  <Pressable
                    onPress={() => onEditSubscription(sub)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.row, styles.cancelMain, pressed && styles.rowPressed]}
                  >
                    <View style={styles.rowLeft}>
                      <View style={styles.iconSlot}>
                        <BrandIcon iconKey={sub.iconKey} name={sub.name} bg={sub.iconBg} iconUrl={sub.iconUrl} size={38} />
                      </View>
                      <View style={styles.textWrap}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {sub.name}
                        </Text>
                        <Text
                          style={[styles.rowSubtitle, daysLeft <= 1 ? styles.cancelUrgent : styles.cancelSoon]}
                          numberOfLines={1}
                        >
                          {label}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                  {onMarkCancelled ? (
                    <ConfirmText label="I cancelled it" confirmLabel="Tap to confirm" neutral onConfirm={() => onMarkCancelled(sub.id)} />
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {expiring.length > 0 && onOpenDocument ? (
        <View style={styles.cancelSection}>
          <View style={styles.header}>
            <Text style={styles.title}>Expiring soon</Text>
          </View>
          <VaultRows items={expiring} today={today} onPress={onOpenDocument} />
        </View>
      ) : null}

      <View style={styles.header}>
        <Text style={styles.title}>Upcoming</Text>
        <Pressable
          onPress={cycleSort}
          style={({ pressed }) => [styles.sortPill, pressed && styles.sortPillPressed]}
          accessibilityLabel={`Sort upcoming renewals, currently ${SORT_LABELS[sortMode]}`}
        >
          <Text style={styles.sortPillText}>{SORT_LABELS[sortMode]}</Text>
          <ChevronDown size={15} color={colors.textSecondary} strokeWidth={2} />
        </Pressable>
      </View>

      {sorted.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nothing else due this month</Text>
          <Text style={styles.emptySubtitle}>
            Add a recurring subscription to track renewals, budgets, and reminders.
          </Text>
          <Pressable style={styles.emptyBtn} onPress={onAddNew}>
            <Text style={styles.emptyBtnText}>Add subscription</Text>
          </Pressable>
        </View>
      ) : (
        <View>
          {sorted.map((group) => {
            const subs = group.items.map((i) => i.subscription);
            const isMulti = subs.length > 1;
            const title = isMulti ? `${subs.length} subscriptions` : subs[0]!.name;
            const trialEnds = !isMulti && subs[0]!.status === "trial" && subs[0]!.nextRenewalDate === group.date;
            const subtitle = `${trialEnds ? "Free trial ends · " : ""}${formatRelativeDay(group.date, today)}`;

            return (
              <Pressable
                key={group.date}
                onPress={() => (isMulti ? onFocusDate(group.date) : onEditSubscription(subs[0]!))}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <View style={styles.rowLeft}>
                  <View style={styles.iconSlot}>
                    {isMulti ? (
                      <IconStack subscriptions={subs} size={38} />
                    ) : (
                      <BrandIcon
                        iconKey={subs[0]!.iconKey}
                        name={subs[0]!.name}
                        bg={subs[0]!.iconBg}
                        iconUrl={subs[0]!.iconUrl}
                        size={38}
                      />
                    )}
                  </View>
                  <View style={styles.textWrap}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {title}
                    </Text>
                    <Text style={styles.rowSubtitle}>{subtitle}</Text>
                  </View>
                </View>
                {isMulti ? null : (
                  <View style={{ marginRight: 8 }}>
                    <WhoBadges shares={subs[0]!.shares} />
                  </View>
                )}
                <Text style={[styles.rowPrice, TABULAR_NUMS]}>
                  {formatMoney(group.total, baseCurrency)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
  container: {
    width: "100%",
    marginTop: 42,
  },
  cancelSection: {
    marginBottom: 28,
  },
  cancelUrgent: {
    color: COLORS.dangerRed,
    fontWeight: "600",
  },
  cancelRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  cancelMain: { flex: 1, minWidth: 0 },
  cancelSoon: {
    color: "#F59E0B",
    fontWeight: "500",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 28,
    marginBottom: 9,
  },
  title: {
    fontSize: 18.5,
    fontWeight: "600",
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  sortPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    height: 28,
    backgroundColor: COLORS.pillBg,
    paddingLeft: 11,
    paddingRight: 9,
    borderRadius: 999,
  },
  sortPillPressed: {
    opacity: 0.75,
  },
  sortPillText: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 61,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: 16,
  },
  rowPressed: {
    backgroundColor: COLORS.bgSubtle,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    flex: 1,
    paddingRight: 12,
  },
  iconSlot: {
    width: 38,
    height: 38,
  },
  textWrap: {
    flexShrink: 1,
  },
  rowTitle: {
    fontSize: 16.5,
    fontWeight: "600",
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  rowSubtitle: {
    fontSize: 13.5,
    fontWeight: "400",
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rowPrice: {
    fontSize: 16.5,
    fontWeight: "600",
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  emptyCard: {
    backgroundColor: COLORS.bgSubtle,
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.text,
  },
  emptySubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: 14,
    backgroundColor: COLORS.todayBg,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  emptyBtnText: {
    color: COLORS.todayText,
    fontSize: 13,
    fontWeight: "600",
  },
});
