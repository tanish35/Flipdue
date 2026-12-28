import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { daysInMonth, formatLongDay, parseDate, type CalendarOccurrence, type Subscription } from "@cadence/shared";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";
import { BrandIcon } from "./BrandIcon";

const ICON = 26;
const LANE = 31;
const RULE = 40;

interface MonthRulerProps {
  year: number;
  month: number;
  today: string;
  occurrences: CalendarOccurrence[];
  onSelect: (sub: Subscription) => void;
}

/** The month as a ruler: one tick per day, with each renewal standing on its date. */
export function MonthRuler({ year, month, today, occurrences, onSelect }: MonthRulerProps) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const [width, setWidth] = useState(342);
  const days = daysInMonth(year, month);
  const now = parseDate(today);
  const todayDay = now.year === year && now.month === month ? now.day : null;
  const x = (day: number) => 1 + ((day - 1) / (days - 1)) * (width - 2);

  // Stack renewals that would overlap into lanes, nearest the ruler first.
  const laneEnds: number[] = [];
  const placed = [...occurrences]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((occ) => {
      const day = parseDate(occ.date).day;
      const left = Math.max(0, Math.min(width - ICON, x(day) - ICON / 2));
      let lane = laneEnds.findIndex((end) => left >= end + 3);
      if (lane < 0) lane = laneEnds.length;
      laneEnds[lane] = left + ICON;
      return { occ, day, left, lane };
    });
  const top = Math.max(1, laneEnds.length) * LANE;

  return (
    <View style={{ height: top + RULE }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {placed.map(({ occ, day, lane }) => (
        <View
          key={`stem-${occ.subscription.id}-${occ.date}`}
          style={[styles.stem, { left: x(day) - 0.5, height: lane * LANE + 5, top: top - lane * LANE - 5 }]}
        />
      ))}
      {placed.map(({ occ, left, lane }) => (
        <Pressable
          key={`${occ.subscription.id}-${occ.date}`}
          onPress={() => onSelect(occ.subscription)}
          accessibilityRole="button"
          accessibilityLabel={`${occ.subscription.name}, ${formatLongDay(occ.date)}${occ.isPaid ? ", paid" : ""}`}
          style={[styles.icon, { left, top: top - (lane + 1) * LANE }]}
        >
          <View style={occ.isPaid && styles.paid}>
            <BrandIcon
              iconKey={occ.subscription.iconKey}
              name={occ.subscription.name}
              bg={occ.subscription.iconBg}
              iconUrl={occ.subscription.iconUrl}
              size={ICON}
            />
          </View>
        </Pressable>
      ))}
      {Array.from({ length: days }, (_, i) => {
        const day = i + 1;
        const isToday = day === todayDay;
        const major = day === 1 || day % 5 === 0;
        return (
          <View
            key={day}
            style={[
              styles.tick,
              { left: x(day) - (isToday ? 1 : 0.5), top: top + 2, height: isToday ? 18 : major ? 12 : 7 },
              major && styles.tickMajor,
              isToday && styles.tickToday,
              todayDay !== null && day < todayDay && !major && { opacity: 0.6 },
            ]}
          />
        );
      })}
      {(todayDay ? [1, todayDay, days] : [1, 15, days])
        .filter((day, i, all) => all.indexOf(day) === i && (day === todayDay || !todayDay || Math.abs(day - todayDay) > 2))
        .map((day) => (
          <Text
            key={day}
            style={[
              styles.label,
              { top: top + 23, left: Math.max(0, Math.min(width - 50, x(day) - 25)) },
              x(day) < 25 && { textAlign: "left" },
              x(day) > width - 25 && { textAlign: "right" },
              day === todayDay && styles.labelToday,
            ]}
          >
            {day === todayDay ? "Today" : day}
          </Text>
        ))}
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    icon: { position: "absolute" },
    paid: { opacity: 0.32 },
    stem: { position: "absolute", width: 1, backgroundColor: COLORS.borderStrong },
    tick: { position: "absolute", width: 1, backgroundColor: COLORS.borderStrong },
    tickMajor: { backgroundColor: COLORS.textMuted },
    tickToday: { width: 2, borderRadius: 1, backgroundColor: COLORS.text },
    label: { position: "absolute", width: 50, textAlign: "center", fontSize: 12, color: COLORS.textMuted },
    labelToday: { fontWeight: "600", color: COLORS.text },
  });
