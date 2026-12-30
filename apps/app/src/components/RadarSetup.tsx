import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Radar } from "../lib/useRadar";
import { openAppSettings, openNotificationAccess } from "../lib/scan";
import { useTheme } from "../lib/themeContext";
import type { ThemeColors } from "../theme";
import { PillButton, SectionTitle, TextAction } from "./ui";

/** The opt-in for payment alerts: what is read, what isn't, and how to stop. */
export function RadarSetup({ radar }: { radar: Radar }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View>
      <SectionTitle>Payment alerts</SectionTitle>
      <Text style={styles.text}>
        Flipdue can spot charges, price changes and money your household sends you, from notifications on this phone.
      </Text>
      <Text style={styles.text}>
        <Text style={styles.strong}>Read: </Text>
        notifications from your messages app, Google Pay, PhonePe, Paytm and BHIM that mention an amount of money.
      </Text>
      <Text style={styles.text}>
        <Text style={styles.strong}>Not read: </Text>
        other apps, and messages with one-time passwords. The text is turned into an amount, name and date on the phone,
        then deleted. None of it is sent to Flipdue.
      </Text>
      <Text style={styles.text}>Alerts are checked when you open the app, not while it's closed.</Text>

      {radar.on && !radar.allowed ? (
        <>
          <Text style={styles.text}>
            <Text style={styles.strong}>One more step: </Text>
            allow notification access for Flipdue. If Android says the setting is restricted, open Flipdue's app info, tap
            the ⋮ menu, choose "Allow restricted settings", then try again.
          </Text>
          <View style={styles.actions}>
            <PillButton label="Notification access" onPress={openNotificationAccess} />
            <PillButton label="App info" onPress={openAppSettings} />
          </View>
        </>
      ) : null}

      <View style={styles.actions}>
        {radar.on ? (
          <>
            <Text style={styles.strong}>{radar.allowed ? "On" : "Waiting for access"}</Text>
            <TextAction label="Turn off and delete" onPress={() => radar.turnOff().catch(() => undefined)} />
          </>
        ) : (
          <PillButton label="Turn on" onPress={() => radar.turnOn().catch(() => undefined)} />
        )}
      </View>
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    text: { marginTop: 8, fontSize: 13.5, lineHeight: 19, color: COLORS.textSecondary },
    strong: { fontSize: 13.5, fontWeight: "600", color: COLORS.text },
    actions: { marginTop: 12, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  });
