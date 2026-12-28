import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, PanResponder, Platform, StyleSheet, View } from "react-native";
import { monthGridDays, type GroupedDayRenewals, type Subscription } from "@cadence/shared";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";
import {
  CalendarPage,
  GRID_INSET,
  GRID_TOP,
  PAGE_RADIUS,
  ROW_HEIGHT,
  pageHeight,
  type MonthPage,
} from "./CalendarPage";
import { DayPopover, type PopoverAnchor } from "./DayPopover";
import { RING_RISE, SpiralRings } from "./SpiralRings";
import { TurningPage } from "./TurningPage";
import { lerp, opensAbove, sheetHeight } from "./popoverGeometry";

const OPEN = { duration: 400, easing: Easing.bezier(0.35, 0.2, 0.4, 1) };
const CLOSE = { duration: 280, easing: Easing.bezier(0.5, 0, 0.75, 0.75) };
const TURN = { duration: 1050, easing: Easing.bezier(0.42, 0.12, 0.7, 0.95) };

interface SpiralCalendarProps {
  year: number;
  month: number;
  today: string;
  baseCurrency: string;
  groupsByDate: Map<string, GroupedDayRenewals>;
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onTurnEnd?: (year: number, month: number) => void;
  onEditSubscription: (sub: Subscription) => void;
}

interface Turn {
  from: MonthPage;
  forward: boolean;
}

export function SpiralCalendar({
  year,
  month,
  today,
  baseCurrency,
  groupsByDate,
  selectedDate,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onTurnEnd,
  onEditSubscription,
}: SpiralCalendarProps) {
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors, shadows), [colors, shadows]);
  const cardRef = useRef<View>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const turnValue = useRef(new Animated.Value(0)).current;
  const reduceMotion = useRef(false);
  const editAfterClose = useRef<Subscription | null>(null);
  const [cardWidth, setCardWidth] = useState(342);
  // Outlives `selectedDate` so the popover can animate back into its day.
  const [anchor, setAnchor] = useState<PopoverAnchor | null>(null);

  const page = useMemo<MonthPage>(() => ({ year, month, groups: groupsByDate }), [year, month, groupsByDate]);

  // A change of month from anywhere turns the page.
  const onTurnEndRef = useRef(onTurnEnd);
  onTurnEndRef.current = onTurnEnd;
  const pendingTurnEnd = useRef<{ year: number; month: number } | null>(null);

  const [shown, setShown] = useState(page);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [turnT, setTurnT] = useState(0);
  if (shown !== page) {
    const months = (p: MonthPage) => p.year * 12 + p.month;
    const delta = months(page) - months(shown);
    setShown(page);
    if (delta !== 0 && !reduceMotion.current) {
      setTurn({ from: shown, forward: delta > 0 });
      setTurnT(0);
    } else if (delta !== 0) {
      pendingTurnEnd.current = { year: page.year, month: page.month };
    }
  }

  useEffect(() => {
    if (pendingTurnEnd.current) {
      const target = pendingTurnEnd.current;
      pendingTurnEnd.current = null;
      onTurnEndRef.current?.(target.year, target.month);
    }
  }, [page]);

  useEffect(() => {
    if (!turn) return;
    turnValue.setValue(0);
    const id = turnValue.addListener(({ value }) => setTurnT(value));
    const animation = Animated.timing(turnValue, { ...TURN, toValue: 1, useNativeDriver: false });
    animation.start(({ finished }) => {
      if (finished) {
        setTurn(null);
        onTurnEndRef.current?.(page.year, page.month);
      }
    });
    return () => {
      turnValue.removeListener(id);
      animation.stop();
    };
  }, [turn, turnValue, page.year, page.month]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        reduceMotion.current = enabled;
      })
      .catch(() => undefined);
  }, []);

  // Swipe sideways, or use the arrow keys, to turn the page.
  const navigate = useRef({ prev: onPrevMonth, next: onNextMonth, blocked: false });
  navigate.current = { prev: onPrevMonth, next: onNextMonth, blocked: Boolean(anchor) };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) < 36) return;
        if (g.dx < 0) navigate.current.next();
        else navigate.current.prev();
      },
    }),
  ).current;

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey || navigate.current.blocked) return;
      if (target?.closest?.("input, textarea, [aria-modal='true'], [role='dialog']")) return;
      if (event.key === "ArrowRight") navigate.current.next();
      if (event.key === "ArrowLeft") navigate.current.prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const animatePopover = useCallback(
    (toValue: 0 | 1, onDone?: () => void) => {
      const { duration, easing } = toValue === 1 ? OPEN : CLOSE;
      Animated.timing(progress, {
        toValue,
        duration: reduceMotion.current ? 0 : duration,
        easing,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished) onDone?.();
      });
    },
    [progress],
  );

  useEffect(() => {
    if (!selectedDate) {
      animatePopover(0, () => {
        setAnchor(null);
        const sub = editAfterClose.current;
        editAfterClose.current = null;
        if (sub) onEditSubscription(sub);
      });
      return;
    }

    const cells = monthGridDays(year, month);
    const index = cells.findIndex((c) => c.date === selectedDate);
    const group = groupsByDate.get(selectedDate);
    if (index < 0 || !group) {
      onSelectDate(null);
      return;
    }

    let cancelled = false;
    cardRef.current?.measureInWindow((x, y, width, height) => {
      if (cancelled) return;
      const dayY = GRID_TOP + (Math.floor(index / 7) + 0.5) * ROW_HEIGHT;
      setAnchor({
        group,
        day: cells[index]!.day,
        dayX: x + GRID_INSET + ((index % 7) + 0.5) * ((width - GRID_INSET * 2) / 7),
        dayY: y + dayY,
        cardLeft: x,
        cardWidth: width,
        above: opensAbove(dayY, sheetHeight(group.items.length), height),
      });
      animatePopover(1);
    });
    return () => {
      cancelled = true;
    };
    // Only a change of selection may open or close the popover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  // Forward lifts the old page off the new one. Back brings the new page over the old one.
  const resting = turn && !turn.forward ? turn.from : page;
  const turning = turn ? (turn.forward ? turn.from : page) : null;
  const lift = turn?.forward ? turnT : 1 - turnT;
  const height = turn ? lerp(pageHeight(turn.from), pageHeight(page), turnT) : pageHeight(page);
  const castShadow = turn ? Math.max(0, 1 - lift / 0.5) * Math.min(1, lift / 0.06) : 0;

  return (
    <View style={[styles.container, { height }]} {...pan.panHandlers}>
      {/* Two more sheets of the pad peeking out below the top page */}
      <View style={[styles.under, styles.underBack]} pointerEvents="none" />
      <View style={[styles.under, styles.underMiddle]} pointerEvents="none" />

      <View
        ref={cardRef}
        collapsable={false}
        style={styles.card}
        onLayout={(e) => setCardWidth(e.nativeEvent.layout.width)}
      >
        <View style={styles.cardClip}>
          <CalendarPage
            page={resting}
            today={today}
            popover={progress}
            openDate={anchor?.group.date}
            onSelectDate={turn ? undefined : onSelectDate}
            onPrevMonth={onPrevMonth}
            onNextMonth={onNextMonth}
          />
          {castShadow > 0 ? (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(20, 20, 30, ${(castShadow * 0.13).toFixed(3)})` }]}
            />
          ) : null}
        </View>
      </View>

      {turning ? <TurningPage page={turning} today={today} width={cardWidth} t={lift} /> : null}

      <View style={styles.rings} pointerEvents="none">
        <SpiralRings width={cardWidth} />
      </View>

      {anchor ? (
        <DayPopover
          anchor={anchor}
          progress={progress}
          baseCurrency={baseCurrency}
          onClose={() => onSelectDate(null)}
          onSelectSubscription={(sub) => {
            editAfterClose.current = sub;
            onSelectDate(null);
          }}
        />
      ) : null}
    </View>
  );
}

// Layers: pages behind the pad (1 to 19), pad (20 to 40), pages in front (100+), rings (900).
const createStyles = (COLORS: ThemeColors, SHADOWS: ReturnType<typeof import("../theme").getShadows>) =>
  StyleSheet.create({
  container: {
    width: "100%",
    zIndex: 5,
    // Sideways drags turn the page; vertical ones still scroll.
    ...(Platform.OS === "web" ? ({ userSelect: "none", touchAction: "pan-y" } as any) : null),
  },
  under: {
    position: "absolute",
    top: 20,
    borderRadius: PAGE_RADIUS,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.pageEdge1,
  },
  underBack: {
    zIndex: 20,
    left: 2.5,
    right: 2.5,
    bottom: -8,
    ...(SHADOWS.card as object),
  },
  underMiddle: {
    zIndex: 30,
    left: 1,
    right: 1,
    bottom: -4,
  },
  card: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 40,
    backgroundColor: COLORS.surface,
    borderRadius: PAGE_RADIUS,
    ...(SHADOWS.page as object),
  },
  cardClip: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: PAGE_RADIUS,
    overflow: "hidden",
  },
  rings: {
    position: "absolute",
    zIndex: 900,
    top: -RING_RISE,
    left: 0,
    right: 0,
  },
});
