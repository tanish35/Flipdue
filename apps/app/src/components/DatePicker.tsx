import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { formatLongDay, formatMonthYear, monthGridDays, parseDate } from "@cadence/shared";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** Month grid for choosing one date, drawn like the main calendar. */
export function DatePicker({ value, today, onChange }: { value: string; today: string; onChange: (date: string) => void }) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const [view, setView] = useState(() => parseDate(value));
  const { monthName, yearText } = formatMonthYear(view.year, view.month);
  const step = (delta: number) => {
    const months = view.year * 12 + view.month - 1 + delta;
    setView({ year: Math.floor(months / 12), month: (months % 12) + 1, day: 1 });
  };
  const cells = monthGridDays(view.year, view.month);

  return (
    <View style={styles.sheet}>
      <View style={styles.head}>
        <Text style={styles.month}>
          {monthName}
          <Text style={styles.year}> {yearText}</Text>
        </Text>
        <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="Previous month" style={styles.nav}>
          <ChevronLeft size={22} color={colors.iconMuted} strokeWidth={1.6} />
        </Pressable>
        <Pressable onPress={() => step(1)} accessibilityRole="button" accessibilityLabel="Next month" style={styles.nav}>
          <ChevronRight size={22} color={colors.iconMuted} strokeWidth={1.6} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {DAYS.map((day, i) => (
          <Text key={i} style={styles.weekday}>
            {day}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} style={styles.week}>
          {cells.slice(row * 7, row * 7 + 7).map((cell) => {
            const selected = cell.date === value;
            return (
              <Pressable
                key={cell.date}
                onPress={() => onChange(cell.date)}
                accessibilityRole="button"
                accessibilityLabel={formatLongDay(cell.date)}
                aria-selected={selected}
                style={styles.day}
              >
                <View style={[styles.dot, cell.date === today && styles.today, selected && styles.selected]}>
                  <Text style={[styles.dayText, !cell.inMonth && { color: colors.textFaint }, selected && { color: colors.todayText }]}>
                    {cell.day}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    sheet: { padding: 12, borderRadius: 18, backgroundColor: COLORS.bgSubtle },
    head: { height: 36, paddingLeft: 8, flexDirection: "row", alignItems: "center" },
    month: { flex: 1, fontSize: 16, fontWeight: "600", color: COLORS.text, letterSpacing: -0.2 },
    year: { fontWeight: "400", color: COLORS.textMuted },
    nav: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
    week: { flexDirection: "row" },
    weekday: { flex: 1, paddingVertical: 6, textAlign: "center", fontSize: 12, color: COLORS.textMuted },
    day: { flex: 1, height: 38, alignItems: "center", justifyContent: "center" },
    dot: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    today: { backgroundColor: COLORS.pillBg },
    selected: { backgroundColor: COLORS.todayBg },
    dayText: { fontSize: 14.5, fontWeight: "500", color: COLORS.text },
  });
