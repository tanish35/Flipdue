import { Platform } from "react-native";

export type ThemeMode = "dark" | "light";

export type ThemeColors = {
  bg: string;
  bgSubtle: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  borderStrong: string;
  divider: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  textFaint: string;
  pillBg: string;
  todayBg: string;
  todayText: string;
  paidGreen: string;
  checkGreen: string;
  savedGreen: string;
  paidGreenBg: string;
  warnAmber: string;
  warnAmberBg: string;
  dangerRed: string;
  dangerRedBg: string;
  infoBlue: string;
  infoBlueBg: string;
  pageEdge1: string;
  pageEdge2: string;
  dockBg: string;
  dockBorder: string;
  iconMuted: string;
};

export const LIGHT_COLORS: ThemeColors = {
  bg: "#FDFDFD",
  bgSubtle: "#F7F7F6",
  surface: "#FFFFFF",
  surfaceRaised: "#FFFFFF",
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
  pageEdge1: "#F8F8FA",
  pageEdge2: "#EFEFF2",
  dockBg: "rgba(255, 255, 255, 0.92)",
  dockBorder: "rgba(0, 0, 0, 0.06)",
  iconMuted: "#707072",
};

export const DARK_COLORS: ThemeColors = {
  bg: "#09090B",
  bgSubtle: "#121216",
  surface: "#16161B",
  surfaceRaised: "#1F1F27",
  border: "#25252F",
  borderStrong: "#343442",
  divider: "#202028",
  text: "#F5F5F7",
  textSecondary: "#A1A1AA",
  textMuted: "#71717A",
  textFaint: "#3F3F46",
  pillBg: "#212129",
  todayBg: "#F5F5F7",
  todayText: "#09090B",
  paidGreen: "#22C55E",
  checkGreen: "#34D399",
  savedGreen: "#34D399",
  paidGreenBg: "rgba(34, 197, 94, 0.14)",
  warnAmber: "#F59E0B",
  warnAmberBg: "rgba(245, 158, 11, 0.14)",
  dangerRed: "#F87171",
  dangerRedBg: "rgba(239, 68, 68, 0.14)",
  infoBlue: "#60A5FA",
  infoBlueBg: "rgba(59, 130, 246, 0.14)",
  pageEdge1: "#121217",
  pageEdge2: "#0D0D11",
  dockBg: "rgba(24, 24, 30, 0.92)",
  dockBorder: "rgba(255, 255, 255, 0.10)",
  iconMuted: "#A1A1AA",
};

// Default static fallback (dark-first)
export const COLORS: ThemeColors = DARK_COLORS;

export const FONT_FAMILY = Platform.select({
  ios: "System",
  android: "sans-serif",
  default: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", system-ui, sans-serif',
});

export function getShadows(isDark: boolean) {
  return {
    card: Platform.select({
      web: {
        boxShadow: isDark
          ? "0 18px 40px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(0, 0, 0, 0.30)"
          : "0 14px 30px rgba(0, 0, 0, 0.05), 0 2px 6px rgba(0, 0, 0, 0.03)",
      },
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: isDark ? 0.38 : 0.08,
        shadowRadius: 24,
      },
      android: { elevation: 6 },
      default: {},
    }),
    page: Platform.select({
      web: {
        boxShadow: isDark
          ? "0 0 0 0.75px rgba(255, 255, 255, 0.10), 0 10px 30px rgba(0, 0, 0, 0.50)"
          : "0 0 0 0.75px rgba(0, 0, 0, 0.07), 0 1px 1.5px rgba(0, 0, 0, 0.14)",
      },
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.45 : 0.16,
        shadowRadius: isDark ? 6 : 1.5,
      },
      android: { elevation: 3 },
      default: {},
    }),
    popover: Platform.select({
      web: {
        filter: isDark
          ? "drop-shadow(0 12px 26px rgba(0, 0, 0, 0.60)) drop-shadow(0 2px 6px rgba(0, 0, 0, 0.35))"
          : "drop-shadow(0 6px 14px rgba(20, 20, 40, 0.16)) drop-shadow(0 1px 3px rgba(20, 20, 40, 0.06))",
      },
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: isDark ? 0.5 : 0.16,
        shadowRadius: 30,
      },
      android: {},
      default: {},
    }),
    icon: Platform.select({
      web: {
        boxShadow: isDark ? "0 2px 8px rgba(0, 0, 0, 0.45)" : "0 1px 5px rgba(0, 0, 0, 0.13)",
      },
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.35 : 0.14,
        shadowRadius: 4,
      },
      android: { elevation: 3 },
      default: {},
    }),
    badge: Platform.select({
      web: { boxShadow: isDark ? "0 1px 4px rgba(0, 0, 0, 0.45)" : "0 1px 3px rgba(0, 0, 0, 0.07)" },
      default: {},
    }),
    dock: Platform.select({
      web: {
        boxShadow: isDark
          ? "0 12px 36px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.10)"
          : "0 8px 30px rgba(0, 0, 0, 0.10), 0 0 0 1px rgba(0, 0, 0, 0.06)",
      },
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: isDark ? 0.45 : 0.12,
        shadowRadius: 18,
      },
      android: { elevation: 8 },
      default: {},
    }),
  };
}

export const SHADOWS = getShadows(true);

export const TABULAR_NUMS = Platform.select({
  web: { fontVariantNumeric: "tabular-nums" } as any,
  default: { fontVariant: ["tabular-nums"] as Array<"tabular-nums"> },
});
