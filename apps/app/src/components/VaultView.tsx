import React, { useContext, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BookUser, Car, FileText, Globe, IdCard, ShieldCheck, Wrench, type LucideIcon } from "lucide-react-native";
import { diffDays, formatRelativeDay, type VaultItem, type VaultKind } from "@cadence/shared";
import { useTheme } from "../lib/themeContext";
import type { ThemeColors } from "../theme";
import { MembersContext } from "./household";
import { PrimaryButton } from "./ui";

export const VAULT_KINDS: Array<{ value: VaultKind; label: string; Icon: LucideIcon }> = [
  { value: "passport", label: "Passport", Icon: BookUser },
  { value: "license", label: "Licence", Icon: IdCard },
  { value: "vehicle", label: "Vehicle", Icon: Car },
  { value: "insurance", label: "Insurance", Icon: ShieldCheck },
  { value: "warranty", label: "Warranty", Icon: Wrench },
  { value: "domain", label: "Domain", Icon: Globe },
  { value: "other", label: "Other", Icon: FileText },
];

export function expiryLabel(expiresOn: string, today: string): string {
  const days = diffDays(today, expiresOn);
  const date = `${formatRelativeDay(expiresOn, today).split(", ")[1]}, ${expiresOn.slice(0, 4)}`;
  if (days < 0) return `Expired ${date}`;
  if (days === 0) return "Expires today";
  if (days === 1) return "Expires tomorrow";
  return days <= 90 ? `Expires in ${days} days` : `Expires ${date}`;
}

export function VaultRows({ items, today, onPress }: { items: VaultItem[]; today: string; onPress: (item: VaultItem) => void }) {
  const members = useContext(MembersContext);
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View>
      {items.map((item) => {
        const Icon = VAULT_KINDS.find((k) => k.value === item.kind)?.Icon ?? FileText;
        const who = members.find((m) => m.id === item.memberId)?.name;
        const urgent = diffDays(today, item.expiresOn) <= 7;
        return (
          <Pressable
            key={item.id}
            onPress={() => onPress(item)}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${item.title}`}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.pillBg }]}
          >
            <View style={styles.icon}>
              <Icon size={19} color={colors.textSecondary} strokeWidth={1.8} />
            </View>
            <View style={styles.text}>
              <Text style={styles.name} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[styles.detail, urgent && { color: colors.dangerRed }]} numberOfLines={1}>
                {expiryLabel(item.expiresOn, today)}
                {who ? ` · ${who}` : ""}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Documents and other things that expire, soonest first. */
export function VaultView({
  items,
  failed,
  today,
  onEdit,
  onAdd,
  onRetry,
}: {
  items: VaultItem[];
  failed: boolean;
  today: string;
  onEdit: (item: VaultItem) => void;
  onAdd: () => void;
  onRetry: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (failed || items.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>{failed ? "Couldn't load your documents" : "No documents yet"}</Text>
        <Text style={styles.emptyText}>
          {failed
            ? "Check your connection and try again."
            : "Add a passport, licence, warranty or anything else with an expiry date, and get reminded in time."}
        </Text>
        <PrimaryButton label={failed ? "Try again" : "Add document"} onPress={failed ? onRetry : onAdd} style={{ marginTop: 20 }} />
      </View>
    );
  }

  return (
    <View style={{ width: "100%" }}>
      <VaultRows items={items} today={today} onPress={onEdit} />
      <PrimaryButton label="Add document" onPress={onAdd} style={{ marginTop: 20 }} />
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    row: {
      minHeight: 61,
      marginHorizontal: -8,
      paddingHorizontal: 8,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 13,
    },
    icon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.pillBg },
    text: { flex: 1, minWidth: 0 },
    name: { fontSize: 16.5, fontWeight: "600", color: COLORS.text, letterSpacing: -0.2 },
    detail: { marginTop: 2, fontSize: 13.5, color: COLORS.textSecondary },
    empty: { paddingTop: 70, alignItems: "center" },
    emptyTitle: { fontSize: 18.5, fontWeight: "600", color: COLORS.text, letterSpacing: -0.3 },
    emptyText: { marginTop: 6, maxWidth: 280, textAlign: "center", fontSize: 14.5, lineHeight: 21, color: COLORS.textSecondary },
  });
