import React, { useMemo } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Check, X } from "lucide-react-native";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";
import { PrimaryButton } from "./ui";

export type TestResult = { ok: boolean; detail: string };

export function TestResultPopup({ result, onClose }: { result: TestResult | null; onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  if (!result) return null;
  const Icon = result.ok ? Check : X;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.card} accessibilityRole="alert">
          <View style={[styles.badge, { backgroundColor: result.ok ? colors.paidGreenBg : colors.dangerRedBg }]}>
            <Icon size={28} strokeWidth={3} color={result.ok ? colors.paidGreen : colors.dangerRed} />
          </View>
          <Text style={styles.title}>{result.ok ? "Test sent" : "Test failed"}</Text>
          <Text style={styles.detail}>{result.detail}</Text>
          <View style={styles.button}>
            <PrimaryButton label={result.ok ? "Done" : "Close"} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "rgba(0,0,0,0.5)" },
    card: {
      width: "100%",
      maxWidth: 340,
      alignItems: "center",
      padding: 28,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    badge: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
    title: { marginTop: 18, fontSize: 22, fontWeight: "800", letterSpacing: -0.4, color: colors.text },
    detail: { marginTop: 8, fontSize: 14, lineHeight: 20, textAlign: "center", color: colors.textSecondary },
    button: { alignSelf: "stretch", marginTop: 22 },
  });
