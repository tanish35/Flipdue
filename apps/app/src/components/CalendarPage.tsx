import React from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Check, ChevronLeft, ChevronRight } from "lucide-react-native";
import { formatMonthYear, monthGridDays, type GroupedDayRenewals } from "@cadence/shared";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";
import { DayIcons } from "./DayIcons";

// Page layout in points, measured from the reference video.
const HEADER_TOP = 16.5;
const HEADER_HEIGHT = 36;
const WEEKDAYS_TOP = HEADER_TOP + HEADER_HEIGHT;
export const GRID_TOP = 81;
export const GRID_INSET = 15;
export const ROW_HEIGHT = 42;
export const PAGE_RADIUS = 22;
const BOTTOM = 15;

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface MonthPage {
  year: number;
  month: number;
  groups: Map<string, GroupedDayRenewals>;
}

export function pageHeight(page: Pick<MonthPage, "year" | "month">): number {
  return GRID_TOP + (monthGridDays(page.year, page.month).length / 7) * ROW_HEIGHT + BOTTOM;
}

interface CalendarPageProps {
  page: MonthPage;
  today: string;
  /** Only draw what falls in this vertical slice. Used by the strips of a turning page. */
  slice?: [number, number];
  /** 0 to 1 while the day popover opens. */
  popover?: Animated.Value;
  openDate?: string | null;
  onSelectDate?: (date: string) => void;
  onPrevMonth?: () => void;
  onNextMonth?: () => void;
}

/** One printed month. Interactive on the pad, inert while the page is turning. */
export function CalendarPage({
  page,
  today,
  slice,
  popover,
  openDate,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
}: CalendarPageProps) {
  const { colors, shadows } = useTheme();
  const styles = React.useMemo(() => createStyles(colors, shadows), [colors, shadows]);
  const [pressedDate, setPressedDate] = React.useState<string | null>(null);
  const { monthName, yearText } = formatMonthYear(page.year, page.month);
  const cells = monthGridDays(page.year, page.month);
  const inSlice = (top: number, height: number) => !slice || (top - 4 < slice[1] && top + height + 6 > slice[0]);

  const iconFade = popover?.interpolate({ inputRange: [0, 0.25, 1], outputRange: [1, 0, 0] });
  const todayFade = popover?.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0, 0] });

  return (
    <>
      {inSlice(HEADER_TOP, HEADER_HEIGHT) ? (
        <View style={styles.header}>
          <Text style={styles.month}>
            {monthName}
            <Text style={styles.year}> {yearText}</Text>
          </Text>
          <View style={styles.nav}>
            <Pressable
              onPress={onPrevMonth}
              disabled={!onPrevMonth}
              style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
              accessibilityRole="button"
              accessibilityLabel="Previous month"
            >
              <ChevronLeft size={25} color={colors.iconMuted} strokeWidth={1.4} />
            </Pressable>
            <Pressable
              onPress={onNextMonth}
              disabled={!onNextMonth}
              style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
              accessibilityRole="button"
              accessibilityLabel="Next month"
            >
              <ChevronRight size={25} color={colors.iconMuted} strokeWidth={1.4} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {inSlice(WEEKDAYS_TOP, GRID_TOP - WEEKDAYS_TOP) ? (
        <View style={styles.weekdays}>
          {WEEKDAYS.map((day) => (
            <Text key={day} style={styles.weekday}>
              {day}
            </Text>
          ))}
        </View>
      ) : null}

      {Array.from({ length: cells.length / 7 }, (_, row) => {
        const top = GRID_TOP + row * ROW_HEIGHT;
        if (!inSlice(top, ROW_HEIGHT)) return null;
        return (
          <View key={row} style={[styles.week, { top }]}>
            {cells.slice(row * 7, row * 7 + 7).map((cell, column) => {
              const group = page.groups.get(cell.date);
              const isToday = cell.date === today;

              if (!group) {
                return (
                  <View key={cell.date} style={styles.day}>
                    <Text style={[styles.dayText, !cell.inMonth && styles.dayTextFaint]}>{cell.day}</Text>
                    {isToday ? (
                      <Animated.View style={[styles.today, { opacity: todayFade ?? 1 }]}>
                        <Text style={styles.todayText}>{cell.day}</Text>
                      </Animated.View>
                    ) : null}
                  </View>
                );
              }

              const isOpen = openDate === cell.date;
              const isPressed = pressedDate === cell.date;
              const count = group.items.length;
              return (
                <Pressable
                  key={cell.date}
                  style={styles.day}
                  disabled={!onSelectDate}
                  onPress={() => onSelectDate?.(cell.date)}
                  onPressIn={() => setPressedDate(cell.date)}
                  onPressOut={() => setPressedDate(null)}
                  accessibilityRole="button"
                  accessibilityLabel={`${monthName} ${cell.day}${isToday ? ", today" : ""}, ${count} ${
                    count === 1 ? "renewal" : "renewals"
                  }${group.allPaid ? ", paid" : ""}`}
                >
                  <Animated.View style={[styles.dayIcons, isOpen && iconFade ? { opacity: iconFade } : null]}>
                    {isPressed ? <View style={styles.pressHalo} /> : null}
                    <DayIcons
                      subscriptions={group.items.map((i) => i.subscription)}
                      tiltRight={column % 3 === 0}
                      gathered={isPressed || isOpen}
                    />
                    <View style={[styles.badgeAnchor, count > 1 && styles.badgeAnchorStack]}>
                      <View style={[styles.badge, isToday && styles.badgeToday]}>
                        {group.allPaid ? (
                          <Check size={10} color={isToday ? colors.todayText : colors.checkGreen} strokeWidth={2.6} />
                        ) : null}
                        <Text style={[styles.badgeText, isToday && styles.badgeTextToday]}>{cell.day}</Text>
                      </View>
                    </View>
                  </Animated.View>
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </>
  );
}

const createStyles = (COLORS: ThemeColors, SHADOWS: ReturnType<typeof import("../theme").getShadows>) =>
  StyleSheet.create({
  header: {
    position: "absolute",
    top: HEADER_TOP,
    left: 0,
    right: 0,
    height: HEADER_HEIGHT,
    paddingLeft: 21,
    paddingRight: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  month: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  year: {
    fontWeight: "400",
    color: COLORS.textMuted,
  },
  nav: {
    flexDirection: "row",
    gap: 5.5,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  navBtnPressed: {
    backgroundColor: COLORS.pillBg,
  },
  weekdays: {
    position: "absolute",
    top: WEEKDAYS_TOP,
    left: GRID_INSET,
    right: GRID_INSET,
    flexDirection: "row",
  },
  weekday: {
    flex: 1,
    marginTop: 4.5,
    lineHeight: 16,
    textAlign: "center",
    fontSize: 12,
    color: COLORS.textMuted,
  },
  week: {
    position: "absolute",
    left: GRID_INSET,
    right: GRID_INSET,
    height: ROW_HEIGHT,
    flexDirection: "row",
  },
  day: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: {
    fontSize: 14.2,
    fontWeight: "500",
    color: COLORS.text,
  },
  dayTextFaint: {
    fontWeight: "400",
    color: COLORS.textFaint,
  },
  today: {
    position: "absolute",
    width: 29,
    height: 29,
    borderRadius: 14.5,
    backgroundColor: COLORS.todayBg,
    alignItems: "center",
    justifyContent: "center",
  },
  todayText: {
    fontSize: 14.2,
    fontWeight: "500",
    color: COLORS.todayText,
  },
  dayIcons: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  pressHalo: {
    position: "absolute",
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.pillBg,
  },
  // Right edge sits just outside the icon, so a paid tick extends to the left.
  badgeAnchor: {
    position: "absolute",
    left: "50%",
    top: "50%",
    marginLeft: -20,
    marginTop: 5.2,
    width: 40,
    alignItems: "flex-end",
  },
  badgeAnchorStack: {
    marginLeft: -17,
  },
  badge: {
    height: 13.5,
    minWidth: 13.5,
    paddingHorizontal: 2,
    borderRadius: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    backgroundColor: COLORS.surfaceRaised,
    ...(SHADOWS.badge as object),
  },
  badgeToday: {
    backgroundColor: COLORS.todayBg,
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  badgeTextToday: {
    color: COLORS.todayText,
  },
});
