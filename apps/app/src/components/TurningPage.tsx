import React, { memo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { CalendarPage, PAGE_RADIUS, pageHeight, type MonthPage } from "./CalendarPage";
import { pageStrips, STRIP_COUNT } from "./pageFlip";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";

interface TurningPageProps {
  page: MonthPage;
  today: string;
  width: number;
  /** 0 = lying on the pad, 1 = hanging behind it. */
  t: number;
}

const StripContent = memo(function StripContent({
  page,
  today,
  top,
  height,
}: {
  page: MonthPage;
  today: string;
  top: number;
  height: number;
}) {
  return <CalendarPage page={page} today={today} slice={[top, top + height]} />;
});

/** A month page mid-turn. Strips layer themselves above or behind the pad. */
export function TurningPage({ page, today, width, t }: TurningPageProps) {
  const { colors, isDark } = useTheme();
  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const height = pageHeight(page);
  const strip = height / STRIP_COUNT;

  return (
    <>
      {pageStrips(t, width, height).map((pose, i) => {
        const top = i * strip;
        return (
          <View
            key={i}
            pointerEvents="none"
            aria-hidden
            style={[
              styles.strip,
              {
                width,
                // Slight overlap hides the seams between strips.
                height: Math.min(strip + 0.8, height - top),
                // In front of the pad, or behind it with nearer strips covering farther ones.
                zIndex: pose.over ? 100 + Math.round(pose.depth) : Math.max(1, 19 + Math.round(pose.depth / 18)),
                transform: [
                  (Platform.OS === "web" ? { matrix3d: pose.matrix } : { matrix: pose.matrix }) as any,
                ],
              },
            ]}
          >
            <View style={[styles.sheet, { top: -top, width, height }, !pose.front && styles.sheetBack]}>
              <View style={[StyleSheet.absoluteFill, !pose.front && styles.hidden]}>
                <StripContent page={page} today={today} top={top} height={strip} />
              </View>
              <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(${isDark ? "0, 0, 0" : "24, 24, 32"}, ${(pose.shade * (isDark ? 0.42 : 0.2)).toFixed(3)})` }]} />
            </View>
          </View>
        );
      })}
    </>
  );
}

const createStyles = (COLORS: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    strip: {
      position: "absolute",
      top: 0,
      left: 0,
      overflow: "hidden",
      transformOrigin: "0% 0%",
    },
    sheet: {
      position: "absolute",
      left: 0,
      borderRadius: PAGE_RADIUS,
      borderWidth: 0.75,
      borderColor: COLORS.borderStrong,
      backgroundColor: COLORS.surface,
      overflow: "hidden",
    },
    sheetBack: {
      backgroundColor: isDark ? "#101015" : "#F7F7F8",
    },
    hidden: {
      opacity: 0,
    },
  });
