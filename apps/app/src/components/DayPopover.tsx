import React, { useEffect, useState } from "react";
import { Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { formatLongDay, formatMoney, type GroupedDayRenewals, type Subscription } from "@cadence/shared";
import { WhoBadges } from "./household";
import { useTheme } from "../lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "../theme";
import { BrandIcon } from "./BrandIcon";
import {
  DAY_CIRCLE,
  HEADER_HEIGHT,
  MAX_VISIBLE_ROWS,
  ROW_HEIGHT,
  SHEET_INSET,
  clamp01,
  lerp,
  sheetFrame,
  sheetHeight,
  sheetPath,
} from "./popoverGeometry";

export interface PopoverAnchor {
  group: GroupedDayRenewals;
  day: number;
  /** Selected day centre and card frame, in window coordinates. */
  dayX: number;
  dayY: number;
  cardLeft: number;
  cardWidth: number;
  above: boolean;
}

interface DayPopoverProps {
  anchor: PopoverAnchor;
  progress: Animated.Value;
  baseCurrency: string;
  onClose: () => void;
  onSelectSubscription: (sub: Subscription) => void;
}

const blur = (px: number) => (Platform.OS === "web" && px > 0.05 ? ({ filter: `blur(${px.toFixed(2)}px)` } as any) : null);

export function DayPopover({ anchor, progress, baseCurrency, onClose, onSelectSubscription }: DayPopoverProps) {
  const { colors, shadows, isDark } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [t, setT] = useState(0);

  useEffect(() => {
    const id = progress.addListener(({ value }) => setT(value));
    return () => progress.removeListener(id);
  }, [progress]);

  const { group, day, dayX, dayY, cardLeft, cardWidth, above } = anchor;
  const items = group.items;
  const height = sheetHeight(items.length);
  const frame = sheetFrame(t, dayX, cardLeft, cardWidth, height);

  // The day circle grows out of the small date badge in the corner of the icon.
  const grow = clamp01(t / 0.28);
  const circle = lerp(13, DAY_CIRCLE, grow);
  const circleX = dayX + lerp(12.5, 0, grow);
  const circleY = dayY + lerp(12, 0, grow);

  // Content fades in from the bottom row upwards while the sheet settles.
  const reveal = (fromBottom: number) => {
    const start = 0.82 + 0.1 * (fromBottom / items.length);
    return clamp01((t - start) / Math.min(0.17, 1 - start));
  };
  const revealStyle = (fromBottom: number) => {
    const opacity = reveal(fromBottom);
    return [{ opacity }, blur((1 - opacity) * 2)];
  };

  const contentTop = above ? dayY - frame.near - height : dayY + frame.near;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Pressable
        style={[styles.scrim, { backgroundColor: `rgba(0, 0, 0, ${((isDark ? 0.45 : 0.15) * t).toFixed(3)})` }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close renewal details"
      />

      <View style={[StyleSheet.absoluteFill, shadows.popover]} pointerEvents="none">
        <Svg width={windowWidth} height={windowHeight} style={{ opacity: clamp01(t / 0.2) }}>
          <Path d={sheetPath(frame, dayX, dayY, above)} fill={colors.surfaceRaised} stroke={isDark ? colors.borderStrong : "none"} strokeWidth={isDark ? 1 : 0} />
        </Svg>
      </View>

      {t > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.dayCircle,
            { width: circle, height: circle, borderRadius: circle / 2, left: circleX - circle / 2, top: circleY - circle / 2 },
          ]}
        >
          <Text style={[styles.dayCircleText, { fontSize: lerp(10, 15.5, grow) }]}>{day}</Text>
        </View>
      ) : null}

      {t > 0.75 ? (
        <View
          pointerEvents={t > 0.95 ? "box-none" : "none"}
          style={[
            styles.content,
            {
              left: cardLeft + SHEET_INSET,
              width: cardWidth - SHEET_INSET * 2,
              top: contentTop,
              height,
              transformOrigin: above ? "50% 100%" : "50% 0%",
              transform: [{ scale: 1 - 1.6 * (1 - t) }],
            },
          ]}
        >
          <View style={[styles.header, revealStyle(items.length)]}>
            <Text style={styles.headerDate}>{formatLongDay(group.date)}</Text>
            <Text style={[styles.headerTotal, TABULAR_NUMS]}>{formatMoney(group.total, baseCurrency)}</Text>
          </View>
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            scrollEnabled={items.length > MAX_VISIBLE_ROWS}
            showsVerticalScrollIndicator={false}
          >
            {items.map((occ, index) => (
              <Pressable
                key={occ.subscription.id}
                onPress={() => onSelectSubscription(occ.subscription)}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${occ.subscription.name}`}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <View style={[styles.rowInner, revealStyle(items.length - 1 - index)]}>
                  <BrandIcon
                    iconKey={occ.subscription.iconKey}
                    name={occ.subscription.name}
                    bg={occ.subscription.iconBg}
                    iconUrl={occ.subscription.iconUrl}
                    size={29}
                  />
                  <Text style={styles.rowName} numberOfLines={1}>
                    {occ.subscription.name}
                  </Text>
                  {occ.subscription.status === "canceled" || occ.subscription.status === "paused" ? (
                    <View style={styles.statusTag}>
                      <Text style={styles.statusTagText}>
                        {occ.subscription.status === "canceled" ? "Canceled" : "Paused"}
                      </Text>
                    </View>
                  ) : null}
                  <WhoBadges shares={occ.subscription.shares} />
                  <Text style={[styles.rowPrice, TABULAR_NUMS]}>{formatMoney(occ.convertedPrice, baseCurrency)}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </Modal>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    scrim: {
      ...StyleSheet.absoluteFillObject,
      ...(Platform.OS === "web" ? ({ outlineStyle: "none", cursor: "default" } as any) : null),
    },
    dayCircle: {
      position: "absolute",
      backgroundColor: COLORS.todayBg,
      alignItems: "center",
      justifyContent: "center",
    },
    dayCircleText: {
      color: COLORS.todayText,
      fontWeight: "600",
    },
    content: {
      position: "absolute",
    },
    header: {
      height: HEADER_HEIGHT,
      marginHorizontal: 17.5,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: COLORS.divider,
    },
    headerDate: {
      fontSize: 17,
      fontWeight: "500",
      color: COLORS.text,
      letterSpacing: -0.3,
    },
    headerTotal: {
      fontSize: 18.5,
      fontWeight: "600",
      color: COLORS.text,
      letterSpacing: -0.3,
    },
    list: {
      flex: 1,
    },
    listContent: {
      paddingTop: 7.3,
      paddingBottom: 7.7,
    },
    row: {
      height: ROW_HEIGHT,
      marginHorizontal: 9.5,
      paddingHorizontal: 8,
      borderRadius: 12,
      justifyContent: "center",
    },
    rowPressed: {
      backgroundColor: COLORS.pillBg,
    },
    rowInner: {
      flexDirection: "row",
      alignItems: "center",
    },
    rowName: {
      flex: 1,
      marginLeft: 12.5,
      marginRight: 8,
      fontSize: 16,
      fontWeight: "400",
      color: COLORS.text,
      letterSpacing: -0.2,
    },
    statusTag: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: COLORS.pillBg,
      marginRight: 6,
    },
    statusTagText: {
      fontSize: 10.5,
      fontWeight: "600",
      color: COLORS.textMuted,
    },
    rowPrice: {
      fontSize: 16,
      fontWeight: "400",
      color: COLORS.textSecondary,
      letterSpacing: -0.2,
    },
  });
