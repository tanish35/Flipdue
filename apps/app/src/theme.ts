import { Platform } from "react-native";

export const COLORS = {
  bg: "#FDFDFD",
  bgSubtle: "#F7F7F6",
  surface: "#FFFFFF",
  border: "#ECECEE",
  borderStrong: "#E0E0E4",
  divider: "#F1F1F3",
  text: "#0E0E10",
  textSecondary: "#6B7280",
  textMuted: "#A1A1AA",
  textFaint: "#D4D4D8",
  pillBg: "#F3F3F4",
  todayBg: "#111113",
  todayText: "#FFFFFF",
  paidGreen: "#16A34A",
  checkGreen: "#2BB08A",
  savedGreen: "#1B7F5F",
  paidGreenBg: "#ECFDF5",
  warnAmber: "#D97706",
  warnAmberBg: "#FFFBEB",
  dangerRed: "#DC2626",
  dangerRedBg: "#FEF2F2",
  infoBlue: "#2563EB",
  infoBlueBg: "#EFF6FF",
};

export const FONT_FAMILY = Platform.select({
  ios: "System",
  android: "sans-serif",
  default: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", system-ui, sans-serif',
});

export const SHADOWS = {
  card: Platform.select({
    web: {
      boxShadow:
        "0 14px 30px rgba(0, 0, 0, 0.05), 0 2px 6px rgba(0, 0, 0, 0.03)",
    },
    ios: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.08,
      shadowRadius: 24,
    },
    android: { elevation: 6 },
    default: {},
  }),
  page: Platform.select({
    web: {
      boxShadow: "0 0 0 0.75px rgba(0, 0, 0, 0.07), 0 1px 1.5px rgba(0, 0, 0, 0.14)",
    },
    ios: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.16,
      shadowRadius: 1.5,
    },
    android: { elevation: 2 },
    default: {},
  }),
  popover: Platform.select({
    web: {
      filter: "drop-shadow(0 6px 14px rgba(20, 20, 40, 0.16)) drop-shadow(0 1px 3px rgba(20, 20, 40, 0.06))",
    },
    ios: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: 0.16,
      shadowRadius: 30,
    },
    android: {},
    default: {},
  }),
  icon: Platform.select({
    web: {
      boxShadow: "0 1px 5px rgba(0, 0, 0, 0.13)",
    },
    ios: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.14,
      shadowRadius: 4,
    },
    android: { elevation: 3 },
    default: {},
  }),
  badge: Platform.select({
    web: { boxShadow: "0 1px 3px rgba(0, 0, 0, 0.07)" },
    default: {},
  }),
  dock: Platform.select({
    web: {
      boxShadow: "0 8px 30px rgba(0, 0, 0, 0.10), 0 0 0 1px rgba(0, 0, 0, 0.06)",
    },
    ios: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 18,
    },
    android: { elevation: 8 },
    default: {},
  }),
};

export const TABULAR_NUMS = Platform.select({
  web: { fontVariantNumeric: "tabular-nums" } as any,
  default: { fontVariant: ["tabular-nums"] as Array<"tabular-nums"> },
});
