import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatMoney, formatRelativeDay } from "@cadence/shared";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";
import type { IdleSubscription } from "../lib/useIdle";
import { BrandIcon } from "./BrandIcon";
import { PillButton, TextAction } from "./ui";

/** Asks whether something that has gone unopened is still worth paying for. */
export function IdleSection({
  idle,
  askForAccess,
  today,
  onKeep,
  onCancel,
  onTurnOn,
  onDecline,
}: {
  idle: IdleSubscription[];
  askForAccess: boolean;
  today: string;
  onKeep: (id: string) => void;
  onCancel: (id: string) => void;
  onTurnOn: () => void;
  onDecline: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (askForAccess) {
    return (
      <View style={styles.card}>
        <Text style={styles.name}>Spot subscriptions you don't use</Text>
        <Text style={styles.meta}>
          Allow usage access and Flipdue will ask before you pay for something you haven't opened in a month. This stays
          on your phone.
        </Text>
        <View style={styles.actions}>
          <PillButton label="Turn on" onPress={onTurnOn} />
          <TextAction label="Not now" onPress={onDecline} />
        </View>
      </View>
    );
  }
  if (!idle.length) return null;

  return (
    <View style={styles.list}>
      <Text style={styles.title}>Still using these?</Text>
      {idle.map(({ subscription: sub, days }) => (
        <View key={sub.id} style={styles.card}>
          <Pressable style={styles.row} onPress={() => onCancel(sub.id)} accessibilityRole="button">
            <BrandIcon iconKey={sub.iconKey} name={sub.name} bg={sub.iconBg} iconUrl={sub.iconUrl} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{sub.name}</Text>
              <Text style={styles.meta}>
                Not opened on this phone in {days} days. {formatMoney(sub.price, sub.currency)}{" "}
                {formatRelativeDay(sub.nextRenewalDate, today)}.
              </Text>
            </View>
          </Pressable>
          <View style={styles.actions}>
            <PillButton label="Remind me to cancel" onPress={() => onCancel(sub.id)} />
            <TextAction label="Keep it" onPress={() => onKeep(sub.id)} />
          </View>
        </View>
      ))}
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    list: { width: "100%", marginTop: 28, gap: 10 },
    title: { fontSize: 18.5, fontWeight: "600", color: COLORS.text, letterSpacing: -0.3 },
    card: { width: "100%", marginTop: 4, padding: 14, gap: 12, borderRadius: 18, backgroundColor: COLORS.bgSubtle },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    name: { fontSize: 16, fontWeight: "600", color: COLORS.text },
    meta: { marginTop: 2, fontSize: 13, lineHeight: 18, color: COLORS.textSecondary },
    actions: { flexDirection: "row", alignItems: "center", gap: 14 },
  });
