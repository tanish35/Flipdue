import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatMoney, formatRelativeDay, type Due } from "@cadence/shared";
import type { Radar } from "../lib/useRadar";
import { useTheme } from "../lib/themeContext";
import type { ThemeColors } from "../theme";
import { PillButton, TextAction } from "./ui";

/** Money received that could be someone's share. A matching amount is not proof, so it takes a tap. */
export function SettleCards({
  settlements,
  today,
  onConfirm,
  onDismiss,
}: {
  settlements: Radar["settlements"];
  today: string;
  onConfirm: (due: Due, payer: string | null, alertId: string) => Promise<void>;
  onDismiss: (ids: string[]) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <>
      {settlements.map(({ alert, matches }) => {
        const amount = formatMoney(alert.amount, alert.currency);
        const from = alert.party ? ` from ${alert.party}` : "";
        const [first] = matches;
        const share = (due: Due) => `${due.memberName}'s ${due.subscriptionName} share`;
        const confirm = (due: Due) => {
          if (busy) return;
          setBusy(true);
          setFailed(false);
          onConfirm(due, alert.party, alert.id)
            .catch(() => setFailed(true))
            .finally(() => setBusy(false));
        };
        return (
          <View key={alert.id} style={styles.card}>
            <Text style={styles.name}>
              {amount}
              {from}
            </Text>
            <Text style={styles.meta}>
              {matches.length === 1
                ? `${first!.nameMatched ? "Looks like" : "Same amount as"} ${share(first!.due)}. Mark paid?`
                : "This amount matches more than one share. Which one was it?"}
            </Text>
            {failed ? <Text style={styles.meta}>That didn't save. Try again.</Text> : null}
            <View style={styles.actions}>
              {matches.length === 1 ? (
                <PillButton label="Mark paid" onPress={() => confirm(first!.due)} />
              ) : (
                matches.map(({ due }) => (
                  <PillButton
                    key={due.id}
                    label={`${due.memberName} · ${due.subscriptionName}, ${formatRelativeDay(due.renewalDate, today).split(", ")[1]}`}
                    onPress={() => confirm(due)}
                  />
                ))
              )}
              <TextAction label="Not this" onPress={() => onDismiss([alert.id])} />
            </View>
          </View>
        );
      })}
    </>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    card: { width: "100%", marginTop: 16, padding: 14, gap: 8, borderRadius: 18, backgroundColor: COLORS.bgSubtle },
    name: { fontSize: 16, fontWeight: "600", color: COLORS.text },
    meta: { fontSize: 13, lineHeight: 18, color: COLORS.textSecondary },
    actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  });
