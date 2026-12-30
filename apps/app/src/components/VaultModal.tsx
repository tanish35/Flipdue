import React, { useContext, useMemo, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { addDays, formatRelativeDay, stepRenewalDate, type VaultInput, type VaultItem, type VaultKind } from "@cadence/shared";
import { useTheme } from "../lib/themeContext";
import type { ThemeColors } from "../theme";
import { DatePicker } from "./DatePicker";
import { MembersContext } from "./household";
import { Choices, ConfirmText, Field, PrimaryButton, Stepper, TextAction } from "./ui";
import { VAULT_KINDS } from "./VaultView";

const REMIND = [7, 30, 60, 90];
const REPEAT = [0, 6, 12, 60, 120];

const repeatLabel = (months: number) =>
  months === 0 ? "Doesn't" : months % 12 === 0 ? (months === 12 ? "Yearly" : `${months / 12} years`) : `${months} months`;

/** Add or edit one document. Mounted only while open, so its state starts fresh each time. */
export function VaultModal({
  editing,
  today,
  onClose,
  onSave,
  onRenew,
  onDelete,
}: {
  editing: VaultItem | null;
  today: string;
  onClose: () => void;
  onSave: (input: VaultInput, id?: string) => Promise<void>;
  onRenew: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const members = useContext(MembersContext);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [title, setTitle] = useState(editing?.title ?? "");
  const [kind, setKind] = useState<VaultKind>(editing?.kind ?? "passport");
  const [expiresOn, setExpiresOn] = useState(editing?.expiresOn ?? addDays(today, 365));
  const [memberId, setMemberId] = useState(editing?.memberId ?? "you");
  const [repeat, setRepeat] = useState(editing?.repeatMonths ?? 0);
  const [remind, setRemind] = useState(editing?.remindDaysBefore ?? 30);
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  };

  const save = () =>
    run(() =>
      onSave(
        {
          title: title.trim() || VAULT_KINDS.find((k) => k.value === kind)!.label,
          kind,
          expiresOn,
          memberId: memberId === "you" ? null : memberId,
          repeatMonths: repeat || null,
          remindDaysBefore: remind,
          notes,
        },
        editing?.id,
      ),
    );

  // Passports and licences run for years, too far to reach month by month.
  const stepYear = (direction: 1 | -1) => setExpiresOn(stepRenewalDate(expiresOn, "yearly", direction));

  const choices = (values: number[], current: number) => (values.includes(current) ? values : [...values, current]);

  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={styles.heading} accessibilityRole="header">
              {editing ? "Edit document" : "New document"}
            </Text>
            <Field value={title} onChangeText={setTitle} maxLength={120} placeholder="Name, e.g. Mum's passport" accessibilityLabel="Name" />
            <Choices<VaultKind> options={VAULT_KINDS} value={kind} onChange={setKind} />

            <View style={styles.line}>
              <Text style={styles.label}>
                Expires {formatRelativeDay(expiresOn, today).split(", ")[1]}, {expiresOn.slice(0, 4)}
              </Text>
              <Stepper label="Year" onStep={stepYear} />
            </View>
            <DatePicker key={expiresOn.slice(0, 4)} value={expiresOn} today={today} onChange={setExpiresOn} />

            {members.length > 0 ? (
              <>
                <Text style={styles.label}>Whose is it?</Text>
                <Choices
                  options={[{ value: "you", label: "You" }, ...members.map((m) => ({ value: m.id, label: m.name }))]}
                  value={memberId}
                  onChange={setMemberId}
                />
              </>
            ) : null}

            <Text style={styles.label}>Remind me</Text>
            <Choices
              options={choices(REMIND, remind).map((d) => ({ value: String(d), label: `${d} days before` }))}
              value={String(remind)}
              onChange={(v) => setRemind(Number(v))}
            />
            <Text style={styles.hint}>You're also reminded a week before and on the day.</Text>

            <Text style={styles.label}>Repeats</Text>
            <Choices
              options={choices(REPEAT, repeat).map((m) => ({ value: String(m), label: repeatLabel(m) }))}
              value={String(repeat)}
              onChange={(v) => setRepeat(Number(v))}
            />

            <Field value={notes} onChangeText={setNotes} maxLength={2000} multiline placeholder="Notes" accessibilityLabel="Notes" />
            <Text style={styles.hint}>Don't enter ID numbers here.</Text>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            <PrimaryButton label={editing ? "Save" : "Add document"} onPress={save} disabled={busy} />
            <View style={styles.line}>
              {editing ? (
                <ConfirmText label="Delete" confirmLabel="Tap again to delete" onConfirm={() => run(() => onDelete(editing.id))} />
              ) : (
                <View />
              )}
              {editing?.repeatMonths ? (
                <ConfirmText
                  neutral
                  label="I renewed it"
                  confirmLabel="Tap to confirm"
                  onConfirm={() => run(() => onRenew(editing.id))}
                />
              ) : null}
              <TextAction label="Cancel" onPress={onClose} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    backdrop: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, backgroundColor: "rgba(0,0,0,0.45)" },
    sheet: {
      width: "100%",
      maxWidth: 440,
      maxHeight: "100%",
      borderRadius: 28,
      overflow: "hidden",
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      ...(Platform.OS === "web" ? ({ boxShadow: "0 24px 60px rgba(0,0,0,0.3)" } as any) : null),
    },
    content: { padding: 24, gap: 12 },
    heading: { fontSize: 19, fontWeight: "600", color: COLORS.text, letterSpacing: -0.4 },
    line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    label: { marginTop: 4, fontSize: 15, fontWeight: "600", color: COLORS.text },
    hint: { fontSize: 13, color: COLORS.textSecondary },
    error: { fontSize: 14, color: COLORS.dangerRed },
  });
