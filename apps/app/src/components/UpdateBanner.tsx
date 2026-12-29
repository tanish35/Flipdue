import React, { useEffect, useState } from "react";
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  checkForUpdate,
  getAutoCheckUpdates,
  onAutoCheckUpdatesChange,
  type AppUpdate,
} from "../lib/updates";
import { useTheme } from "../lib/themeContext";

const RECHECK_MS = 6 * 60 * 60 * 1000;

/** Offers a newer version of the installed app, and installs it in place. */
export function UpdateBanner() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [autoCheck, setAutoCheck] = useState(true);
  const [update, setUpdate] = useState<AppUpdate | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    void getAutoCheckUpdates().then(setAutoCheck);
    return onAutoCheckUpdatesChange((enabled) => {
      setAutoCheck(enabled);
      if (!enabled) setUpdate(null);
    });
  }, []);

  useEffect(() => {
    if (!autoCheck) return;
    // Offline or GitHub unreachable just means asking again later.
    const check = () => void checkForUpdate().then(setUpdate).catch(() => undefined);
    check();
    const timer = setInterval(check, RECHECK_MS);
    const sub = AppState.addEventListener("change", (state) => state === "active" && check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [autoCheck]);

  if (!autoCheck || !update || update.version === dismissed) return null;

  const install = async () => {
    setBusy(true);
    setNote(null);
    try {
      const result = await update.install();
      if (result === "permission") setNote("Allow installs from Flipdue, come back and tap Update again.");
    } catch {
      setNote("The update did not download. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const detail =
    note ?? (busy ? "Downloading…" : Platform.OS === "android" ? "Android will ask you to confirm." : "Restarts when done.");

  return (
    <View pointerEvents="box-none" style={[styles.anchor, { bottom: insets.bottom + 88 }]}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.text}>
          <Text style={[styles.title, { color: colors.text }]}>Flipdue {update.version} is ready</Text>
          <Text style={[styles.detail, { color: colors.textMuted }]}>{detail}</Text>
        </View>
        {busy ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <>
            <Pressable accessibilityRole="button" onPress={() => setDismissed(update.version)} hitSlop={8}>
              <Text style={[styles.later, { color: colors.textMuted }]}>Later</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => void install()}
              style={[styles.button, { backgroundColor: colors.text }]}
            >
              <Text style={[styles.buttonText, { color: colors.surface }]}>Update</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: 16,
    zIndex: 9999,
    elevation: 24,
  },
  card: {
    width: "100%",
    maxWidth: 440,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    zIndex: 9999,
    elevation: 24,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  text: { flex: 1 },
  title: { fontSize: 14.5, fontWeight: "700" },
  detail: { fontSize: 12.5, marginTop: 2 },
  later: { fontSize: 13.5, fontWeight: "600" },
  button: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999 },
  buttonText: { fontSize: 13.5, fontWeight: "700" },
});
