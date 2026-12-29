import React, { useMemo } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Apple, Check, Download, Globe, Monitor, Smartphone } from "lucide-react-native";
import { useTheme } from "../../lib/themeContext";
import type { ThemeColors } from "../../theme";
import { DOWNLOADS, visitorPlatform, type VisitorPlatform } from "./downloads";
import { Reveal } from "./motion";

interface Platform {
  key: VisitorPlatform;
  name: string;
  Icon: typeof Apple;
  benefits: string[];
  url?: string;
  action?: string;
  note?: string;
  alts?: { label: string; url: string }[];
}

const PLATFORMS: Platform[] = [
  {
    key: "android",
    name: "Android",
    Icon: Smartphone,
    benefits: [
      "Add subscriptions by sharing a screenshot",
      "Finds subscription apps already on your phone",
      "Flags the ones you haven't opened in a month",
      "Reminders on the phone, even when offline",
      "Sign in with your phone's Google account",
    ],
    url: DOWNLOADS.android,
    action: "Download APK",
    alts: [
      { label: "older phone? universal APK", url: DOWNLOADS.androidUniversal },
      { label: "add to Obtainium", url: DOWNLOADS.obtainium },
    ],
    note: "Your phone will ask you to allow installs from the browser.",
  },
  {
    key: "mac",
    name: "Mac",
    Icon: Apple,
    benefits: [
      "Its own window in your Dock",
      "Menu bar and shortcuts: ⌘N to add, ⌘1–5 to switch",
      "Native macOS notifications while it's open",
    ],
    url: DOWNLOADS.mac,
    action: "Download DMG",
    note: "Apple silicon. Unsigned by Apple: right-click, then Open, the first time.",
  },
  {
    key: "windows",
    name: "Windows",
    Icon: Monitor,
    benefits: [
      "Its own window in your taskbar",
      "Keyboard shortcuts: Ctrl+N to add, Ctrl+1–5 to switch",
      "Windows notifications while it's open",
    ],
    url: DOWNLOADS.windows,
    action: "Download .exe",
    note: "64-bit Windows.",
    alts: [{ label: "or the .msi", url: DOWNLOADS.windowsMsi }],
  },
  {
    key: "ios",
    name: "iPhone",
    Icon: Apple,
    benefits: ["A native iPhone app is on the way", "Until then, the web app works in Safari"],
  },
];

export function Platforms({ wide, onSignIn }: { wide: boolean; onSignIn: () => void }) {
  const { colors, shadows, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, shadows), [colors, shadows, isDark]);
  const mine = visitorPlatform();
  // The visitor's own platform comes first.
  const ordered = [...PLATFORMS].sort((a, b) => Number(b.key === mine) - Number(a.key === mine));

  return (
    <View>
      <View style={[styles.grid, wide && styles.gridWide]}>
        {ordered.map((p) => (
          <View key={p.key} style={[styles.card, wide && styles.cardWide, p.key === mine && styles.cardMine]}>
            <View style={styles.head}>
              <p.Icon size={18} color={colors.text} strokeWidth={2} />
              <Text style={styles.name}>{p.name}</Text>
              {p.key === mine ? <Text style={styles.yours}>Your device</Text> : null}
              {!p.url ? <Text style={styles.soon}>Coming soon</Text> : null}
            </View>
            <View style={styles.benefits}>
              {p.benefits.map((benefit) => (
                <View key={benefit} style={styles.benefit}>
                  <Check size={13} color={colors.checkGreen} strokeWidth={2.6} style={{ marginTop: 3 }} />
                  <Text style={styles.benefitText}>{benefit}</Text>
                </View>
              ))}
            </View>
            {p.url ? (
              <>
                <Pressable
                  onPress={() => Linking.openURL(p.url!)}
                  style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
                  accessibilityRole="link"
                >
                  <Download size={15} color={colors.todayText} strokeWidth={2.3} />
                  <Text style={styles.buttonText}>{p.action}</Text>
                </Pressable>
                <Text style={styles.note}>
                  {p.note}
                  {p.alts?.map((alt, index) => (
                    <React.Fragment key={alt.url}>
                      {index > 0 ? " · " : " "}
                      <Text style={styles.altLink} accessibilityRole="link" onPress={() => Linking.openURL(alt.url)}>
                        {alt.label}
                      </Text>
                    </React.Fragment>
                  ))}
                </Text>
              </>
            ) : null}
          </View>
        ))}
      </View>
      <Reveal>
        <View style={styles.web}>
          <Globe size={18} color={colors.text} strokeWidth={2} />
          <Text style={styles.webText}>
            Or skip installing: the web app runs in any browser and can send push notifications with the tab closed.
          </Text>
          <Pressable onPress={onSignIn} style={({ pressed }) => [styles.webButton, pressed && { opacity: 0.8 }]}>
            <Text style={styles.webButtonText}>Open web app</Text>
          </Pressable>
        </View>
      </Reveal>
    </View>
  );
}

const createStyles = (C: ThemeColors, SHADOWS: ReturnType<typeof import("../../theme").getShadows>) =>
  StyleSheet.create({
    grid: { gap: 12 },
    gridWide: { flexDirection: "row", flexWrap: "wrap" },
    card: { backgroundColor: C.surface, borderRadius: 22, borderWidth: 1, borderColor: C.border, padding: 20, ...(SHADOWS.card as object) },
    cardWide: { flexBasis: "46%", flexGrow: 1, maxWidth: "49.4%" },
    cardMine: { borderColor: C.text, borderWidth: 1.5 },
    head: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
    name: { fontSize: 18, fontWeight: "700", color: C.text, letterSpacing: -0.4, flex: 1 },
    yours: { fontSize: 11.5, fontWeight: "700", color: C.savedGreen },
    soon: { fontSize: 11.5, fontWeight: "700", color: C.warnAmber },
    benefits: { gap: 8, flexGrow: 1, marginBottom: 16 },
    benefit: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    benefitText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: C.textSecondary },
    button: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      height: 44,
      borderRadius: 999,
      backgroundColor: C.todayBg,
    },
    buttonText: { color: C.todayText, fontSize: 14, fontWeight: "600" },
    note: { marginTop: 9, fontSize: 11.5, lineHeight: 16, color: C.textMuted, textAlign: "center" },
    altLink: { color: C.text, fontWeight: "600" },
    web: {
      marginTop: 12,
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 12,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.bgSubtle,
      padding: 16,
    },
    webText: { flex: 1, minWidth: 180, fontSize: 13.5, lineHeight: 19, color: C.textSecondary },
    webButton: { borderRadius: 999, borderWidth: 1, borderColor: C.borderStrong, backgroundColor: C.surface, paddingHorizontal: 16, paddingVertical: 9 },
    webButtonText: { fontSize: 13, fontWeight: "600", color: C.text },
  });
