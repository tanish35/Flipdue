import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { formatLongDay, formatMonthYear, monthGridDays, parseDate } from "@cadence/shared";
import { COLORS } from "../theme";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** Month grid for choosing one date, drawn like the main calendar. */
export function DatePicker({ value, today, onChange }: { value: string; today: string; onChange: (date: string) => void }) {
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
          <ChevronLeft size={22} color="#707072" strokeWidth={1.6} />
        </Pressable>
        <Pressable onPress={() => step(1)} accessibilityRole="button" accessibilityLabel="Next month" style={styles.nav}>
          <ChevronRight size={22} color="#707072" strokeWidth={1.6} />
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
                  <Text style={[styles.dayText, !cell.inMonth && { color: "#C4C4C7" }, selected && { color: "#FFFFFF" }]}>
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

const styles = StyleSheet.create({
  sheet: { padding: 12, borderRadius: 18, backgroundColor: "#F6F6F7" },
  head: { height: 36, paddingLeft: 8, flexDirection: "row", alignItems: "center" },
  month: { flex: 1, fontSize: 16, fontWeight: "600", color: COLORS.text, letterSpacing: -0.2 },
  year: { fontWeight: "400", color: "#9A9A9C" },
  nav: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  week: { flexDirection: "row" },
  weekday: { flex: 1, paddingVertical: 6, textAlign: "center", fontSize: 12, color: "#A0A0A2" },
  day: { flex: 1, height: 38, alignItems: "center", justifyContent: "center" },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  today: { backgroundColor: "#E6E6E8" },
  selected: { backgroundColor: COLORS.todayBg },
  dayText: { fontSize: 14.5, fontWeight: "500", color: COLORS.text },
});
