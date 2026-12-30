import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatMoney, formatRelativeDay, type Subscription } from "@cadence/shared";
import type { Radar, RadarService } from "../lib/useRadar";
import { useTheme } from "../lib/themeContext";
import type { ThemeColors } from "../theme";
import { PillButton, TextAction } from "./ui";

type Card = Radar["cards"][number] & { subscription: Subscription | null; service: RadarService | null };

/** What the phone's payment alerts turned up. Nothing changes without a tap. */
export function RadarCards({
  cards,
  today,
  onAdd,
  onUpdatePrice,
  onPlanCancel,
  onDismiss,
}: {
  cards: Radar["cards"];
  today: string;
  onAdd: (card: Card) => void;
  onUpdatePrice: (subscription: Subscription, price: number) => Promise<void>;
  onPlanCancel: (subscription: Subscription) => Promise<void>;
  onDismiss: (ids: string[]) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [failed, setFailed] = useState<string | null>(null);
  if (!cards.length) return null;

  const day = (date: string) => formatRelativeDay(date, today).replace(/^(Today|Tomorrow|Yesterday), /, (m) => m.toLowerCase());

  return (
    <View style={styles.list}>
      <Text style={styles.title}>Spotted in your alerts</Text>
      {(cards as Card[]).map((card) => {
        const { alert, subscription, service, kind, ids } = card;
        const name = subscription?.name ?? service?.name ?? alert.party ?? "A payment";
        const amount = formatMoney(alert.amount, alert.currency);
        const when = alert.date ? ` ${day(alert.date)}` : "";
        const [heading, detail] =
          kind === "after_cancel"
            ? [
                "Charged after you cancelled",
                `${name}: ${amount}${when}${alert.kind === "upcoming_debit" ? " is due to be charged" : " was charged"}.`,
              ]
            : kind === "price"
              ? [`${name} changed price`, `${formatMoney(subscription!.price, subscription!.currency)} before, now ${amount}.`]
              : kind === "upcoming"
                ? [`${name} will charge ${amount}`, alert.date ? `Due ${day(alert.date)}.` : "Coming up soon."]
                : [alert.kind === "mandate_created" ? `New autopay: ${name}` : `New payment: ${name}`, `${amount}${when}. Not in your list yet.`];
        const act = (action: Promise<void>) => {
          setFailed(null);
          action.then(() => onDismiss(ids)).catch(() => setFailed(alert.id));
        };
        return (
          <View key={alert.id} style={styles.card}>
            <View>
              <Text style={[styles.name, kind === "after_cancel" && { color: colors.dangerRed }]}>{heading}</Text>
              <Text style={styles.meta}>{detail}</Text>
              {failed === alert.id ? <Text style={styles.meta}>That didn't save. Try again.</Text> : null}
            </View>
            <View style={styles.actions}>
              {kind === "new" ? <PillButton label="Add" onPress={() => onAdd(card)} /> : null}
              {kind === "price" ? (
                <PillButton label="Update price" onPress={() => act(onUpdatePrice(subscription!, alert.amount))} />
              ) : null}
              {kind === "price" || kind === "upcoming" ? (
                <PillButton label="Plan cancel" onPress={() => act(onPlanCancel(subscription!))} />
              ) : null}
              <TextAction label="Dismiss" onPress={() => onDismiss(ids)} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    list: { width: "100%", marginTop: 28, gap: 10 },
    title: { fontSize: 18.5, fontWeight: "600", color: COLORS.text, letterSpacing: -0.3 },
    card: { width: "100%", padding: 14, gap: 12, borderRadius: 18, backgroundColor: COLORS.bgSubtle },
    name: { fontSize: 16, fontWeight: "600", color: COLORS.text },
    meta: { marginTop: 2, fontSize: 13, lineHeight: 18, color: COLORS.textSecondary },
    actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  });
