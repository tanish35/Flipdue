import React, { useContext, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatMoney, formatRelativeDay, percentFor, type Due, type Subscription } from "@cadence/shared";
import { api } from "../lib/api";
import { useTheme } from "../lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "../theme";
import { MembersContext } from "./household";
import { TextAction } from "./ui";

const STATUS = { unpaid: "Not paid", claimed: "Says they've paid", paid: "Paid" } as const;

/** Who shares this subscription, what each pays, and whether they have for the coming renewal. */
export function SharingPanel({
  subscription,
  dues,
  today,
  onChanged,
}: {
  subscription: Subscription;
  dues: Due[];
  today: string;
  onChanged: () => Promise<void>;
}) {
  const members = useContext(MembersContext);
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const settle = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not go through. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>Sharing with</Text>
      <Text style={styles.detail}>Renewal {formatRelativeDay(subscription.nextRenewalDate, today)}</Text>
      {subscription.shares.map((share) => {
        const member = members.find((m) => m.id === share.memberId);
        // The recorded amount is what their email asked for; before that, work it out.
        const due = dues.find(
          (d) =>
            d.memberId === share.memberId &&
            d.subscriptionId === subscription.id &&
            d.renewalDate === subscription.nextRenewalDate,
        );
        const amount = due
          ? formatMoney(due.amount, due.currency)
          : formatMoney((subscription.price * percentFor(subscription.shares, share.memberId)) / 100, subscription.currency);
        const status = due?.status ?? "unpaid";
        const name = member?.name ?? "You";
        return (
          <View key={share.memberId ?? "you"} style={styles.person}>
            <View style={styles.line}>
              <View style={[styles.dot, { backgroundColor: member?.color ?? colors.textMuted }]} />
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
              <Text style={[styles.amount, TABULAR_NUMS]}>{amount}</Text>
            </View>
            {member ? (
              <View style={styles.line}>
                <Text style={[styles.detail, styles.status, status === "paid" && styles.paid]}>{STATUS[status]}</Text>
                {status === "unpaid" ? (
                  <TextAction
                    label="Mark paid"
                    onPress={() => settle(() => api.markSharePaid(subscription.id, member.id))}
                  />
                ) : null}
                {status === "claimed" ? (
                  <>
                    <TextAction label="Confirm" onPress={() => settle(() => api.updateDue(due!.id, "paid"))} />
                    <TextAction label="Not received" onPress={() => settle(() => api.updateDue(due!.id, "unpaid"))} />
                  </>
                ) : null}
                {status === "paid" ? (
                  <TextAction label="Undo" onPress={() => settle(() => api.updateDue(due!.id, "unpaid"))} />
                ) : null}
              </View>
            ) : (
              <Text style={[styles.detail, styles.status]}>{share.percent}% of the bill</Text>
            )}
          </View>
        );
      })}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    panel: { gap: 4 },
    heading: { fontSize: 19, fontWeight: "600", letterSpacing: -0.4, color: COLORS.text },
    detail: { fontSize: 13, color: COLORS.textSecondary },
    person: { paddingVertical: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
    line: { flexDirection: "row", alignItems: "center", gap: 10 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    name: { flex: 1, fontSize: 16, color: COLORS.text },
    amount: { fontSize: 16, fontWeight: "600", color: COLORS.text },
    status: { flex: 1, paddingLeft: 20 },
    paid: { color: COLORS.text, fontWeight: "600" },
    error: { marginTop: 8, fontSize: 14, color: COLORS.dangerRed },
  });
