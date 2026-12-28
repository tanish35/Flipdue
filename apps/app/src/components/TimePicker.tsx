import React, { useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { hapticSelection } from "../lib/haptics";
import { useTheme } from "../lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "../theme";
import { PrimaryButton } from "./ui";

const ITEM = 40;
const VISIBLE = 5;

const HOURS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
const MINUTES = Array.from({ length: 60 }, (_, i) => ({ value: i, label: String(i).padStart(2, "0") }));
const HALVES = [
  { value: 0, label: "AM" },
  { value: 1, label: "PM" },
];

/** One scrolling column; the chosen value sits in the highlighted middle band. */
function Wheel({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ value: number; label: string }>;
  value: number;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const ref = useRef<ScrollView>(null);
  const index = options.findIndex((o) => o.value === value);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const centre = (i: number, animated: boolean) => ref.current?.scrollTo({ y: i * ITEM, animated });

  return (
    <ScrollView
      ref={ref}
      style={styles.wheel}
      contentContainerStyle={{ paddingVertical: ITEM * Math.floor(VISIBLE / 2) }}
      showsVerticalScrollIndicator={false}
      nestedScrollEnabled
      onLayout={() => centre(index, false)}
      scrollEventThrottle={16}
      // Web has no "momentum end" event, so wait for the scrolling to pause.
      onScroll={(e) => {
        const y = e.nativeEvent.contentOffset.y;
        if (settle.current) clearTimeout(settle.current);
        settle.current = setTimeout(() => {
          const i = Math.max(0, Math.min(options.length - 1, Math.round(y / ITEM)));
          if (Math.abs(y - i * ITEM) > 1) centre(i, true);
          if (options[i]!.value !== value) {
            hapticSelection();
            onChange(options[i]!.value);
          }
        }, 120);
      }}
      accessibilityLabel={label}
    >
      {options.map((o, i) => (
        <Pressable
          key={o.value}
          onPress={() => {
            onChange(o.value);
            centre(i, true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${label} ${o.label}`}
          aria-selected={o.value === value}
          style={styles.item}
        >
          <Text style={[styles.text, TABULAR_NUMS, o.value === value && styles.textOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Alarm-clock style picker over minutes after midnight. */
export function TimePicker({ minutes, onSet }: { minutes: number; onSet: (minutes: number) => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [hour, setHour] = useState(Math.floor(minutes / 60) % 12 || 12);
  const [minute, setMinute] = useState(minutes % 60);
  const [half, setHalf] = useState(minutes >= 720 ? 1 : 0);

  return (
    <View style={styles.picker}>
      <View style={styles.wheels}>
        <View style={styles.band} pointerEvents="none" />
        <Wheel label="Hour" options={HOURS} value={hour} onChange={setHour} />
        <Text style={styles.colon}>:</Text>
        <Wheel label="Minute" options={MINUTES} value={minute} onChange={setMinute} />
        <Wheel label="AM or PM" options={HALVES} value={half} onChange={setHalf} />
      </View>
      <PrimaryButton label="Set time" onPress={() => onSet(((hour % 12) + half * 12) * 60 + minute)} />
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    picker: { gap: 12 },
    wheels: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, height: ITEM * VISIBLE },
    band: { position: "absolute", left: 0, right: 0, top: ITEM * 2, height: ITEM, borderRadius: 12, backgroundColor: COLORS.pillBg },
    wheel: { width: 68, height: ITEM * VISIBLE, flexGrow: 0 },
    item: { height: ITEM, alignItems: "center", justifyContent: "center" },
    text: { fontSize: 18, color: COLORS.textMuted },
    textOn: { fontSize: 22, fontWeight: "600", color: COLORS.text },
    colon: { fontSize: 22, fontWeight: "600", color: COLORS.text },
  });
