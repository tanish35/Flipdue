import { Platform } from "react-native";

export type ThemeMode = "dark" | "light";

export type ThemeId =
  | "obsidian"
  | "paper"
  | "midnight"
  | "matcha"
  | "espresso"
  | "sakura"
  | "synthwave"
  | "ocean";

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
  accent: string;
  accentSoft: string;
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

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  mode: ThemeMode;
  colors: ThemeColors;
  /** Subtle ambient glow stops rendered behind the desk calendar. */
  ambient: [string, string, string];
  swatchBg: string;
}

export const LIGHT_COLORS: ThemeColors = {
  bg: "#F8F8F7",
  bgSubtle: "#F1F1EF",
  surface: "#FFFFFF",
  surfaceRaised: "#FFFFFF",
  border: "#E9E9EC",
  borderStrong: "#DCDCE2",
  divider: "#F0F0F3",
  text: "#0E0E10",
  textSecondary: "#646B76",
  textMuted: "#989EA8",
  textFaint: "#CFD3DA",
  pillBg: "#F1F1F4",
  todayBg: "#111113",
  todayText: "#FFFFFF",
  accent: "#111113",
  accentSoft: "rgba(17, 17, 19, 0.08)",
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
  pageEdge1: "#F4F4F6",
  pageEdge2: "#EAEAEE",
  dockBg: "rgba(255, 255, 255, 0.90)",
  dockBorder: "rgba(0, 0, 0, 0.07)",
  iconMuted: "#6B6B70",
};

export const DARK_COLORS: ThemeColors = {
  bg: "#09090B",
  bgSubtle: "#121216",
  surface: "#16161B",
  surfaceRaised: "#1E1E26",
  border: "#25252F",
  borderStrong: "#353544",
  divider: "#202028",
  text: "#F5F5F7",
  textSecondary: "#A1A1AA",
  textMuted: "#71717A",
  textFaint: "#3F3F46",
  pillBg: "#21212A",
  todayBg: "#F5F5F7",
  todayText: "#09090B",
  accent: "#34D399",
  accentSoft: "rgba(52, 211, 153, 0.14)",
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
  dockBg: "rgba(22, 22, 28, 0.88)",
  dockBorder: "rgba(255, 255, 255, 0.10)",
  iconMuted: "#A1A1AA",
};

export const THEMES: ThemeDefinition[] = [
  {
    id: "obsidian",
    name: "Obsidian",
    tagline: "Studio ink & emerald",
    mode: "dark",
    swatchBg: "#09090B",
    ambient: ["rgba(52, 211, 153, 0.08)", "rgba(59, 130, 246, 0.05)", "rgba(9, 9, 11, 0)"],
    colors: DARK_COLORS,
  },
  {
    id: "paper",
    name: "Paper",
    tagline: "Crisp gallery desk",
    mode: "light",
    swatchBg: "#F8F8F7",
    ambient: ["rgba(16, 185, 129, 0.07)", "rgba(99, 102, 241, 0.05)", "rgba(248, 248, 247, 0)"],
    colors: LIGHT_COLORS,
  },
  {
    id: "midnight",
    name: "Midnight",
    tagline: "Indigo sky & frost",
    mode: "dark",
    swatchBg: "#080D1A",
    ambient: ["rgba(96, 165, 250, 0.16)", "rgba(129, 140, 248, 0.10)", "rgba(8, 13, 26, 0)"],
    colors: {
      bg: "#080D1A",
      bgSubtle: "#0E1629",
      surface: "#121C33",
      surfaceRaised: "#192642",
      border: "#223254",
      borderStrong: "#304570",
      divider: "#1C2946",
      text: "#EEF4FF",
      textSecondary: "#9CB0D4",
      textMuted: "#6B82AA",
      textFaint: "#364A70",
      pillBg: "#1A2744",
      todayBg: "#60A5FA",
      todayText: "#061124",
      accent: "#60A5FA",
      accentSoft: "rgba(96, 165, 250, 0.16)",
      paidGreen: "#34D399",
      checkGreen: "#38BDF8",
      savedGreen: "#34D399",
      paidGreenBg: "rgba(52, 211, 153, 0.14)",
      warnAmber: "#FBBF24",
      warnAmberBg: "rgba(251, 191, 36, 0.14)",
      dangerRed: "#FB7185",
      dangerRedBg: "rgba(251, 113, 133, 0.15)",
      infoBlue: "#7DD3FC",
      infoBlueBg: "rgba(125, 211, 252, 0.14)",
      pageEdge1: "#0F182E",
      pageEdge2: "#0B1222",
      dockBg: "rgba(18, 28, 51, 0.88)",
      dockBorder: "rgba(147, 197, 253, 0.16)",
      iconMuted: "#9CB0D4",
    },
  },
  {
    id: "matcha",
    name: "Matcha",
    tagline: "Warm sage & linen",
    mode: "light",
    swatchBg: "#F3F6EF",
    ambient: ["rgba(46, 125, 91, 0.12)", "rgba(163, 190, 140, 0.14)", "rgba(243, 246, 239, 0)"],
    colors: {
      bg: "#F3F6EF",
      bgSubtle: "#EAEFE4",
      surface: "#FCFDF9",
      surfaceRaised: "#FFFFFF",
      border: "#DCE3D3",
      borderStrong: "#C8D3BC",
      divider: "#E5EBDD",
      text: "#18241C",
      textSecondary: "#516356",
      textMuted: "#7E9082",
      textFaint: "#C0CCB8",
      pillBg: "#E6ECE0",
      todayBg: "#24543E",
      todayText: "#F6FAF4",
      accent: "#2E7D5B",
      accentSoft: "rgba(46, 125, 91, 0.12)",
      paidGreen: "#2E7D5B",
      checkGreen: "#2E7D5B",
      savedGreen: "#1F5E42",
      paidGreenBg: "rgba(46, 125, 91, 0.12)",
      warnAmber: "#C27803",
      warnAmberBg: "#FEF7E6",
      dangerRed: "#C2413B",
      dangerRedBg: "#FDEEEE",
      infoBlue: "#2C6E7F",
      infoBlueBg: "#E8F4F7",
      pageEdge1: "#EEF2E8",
      pageEdge2: "#E2E8DA",
      dockBg: "rgba(252, 253, 249, 0.90)",
      dockBorder: "rgba(36, 84, 62, 0.10)",
      iconMuted: "#516356",
    },
  },
  {
    id: "espresso",
    name: "Espresso",
    tagline: "Roasted umber & brass",
    mode: "dark",
    swatchBg: "#120D0A",
    ambient: ["rgba(226, 164, 94, 0.15)", "rgba(180, 106, 62, 0.10)", "rgba(18, 13, 10, 0)"],
    colors: {
      bg: "#120D0A",
      bgSubtle: "#1A130F",
      surface: "#221914",
      surfaceRaised: "#2C211A",
      border: "#382A21",
      borderStrong: "#4C3A2E",
      divider: "#2E231B",
      text: "#F6EFE7",
      textSecondary: "#BFA995",
      textMuted: "#8F7865",
      textFaint: "#4D3B2F",
      pillBg: "#2C211B",
      todayBg: "#E2A45E",
      todayText: "#160F0A",
      accent: "#E2A45E",
      accentSoft: "rgba(226, 164, 94, 0.16)",
      paidGreen: "#6CC58B",
      checkGreen: "#E2A45E",
      savedGreen: "#6CC58B",
      paidGreenBg: "rgba(108, 197, 139, 0.14)",
      warnAmber: "#F0B86E",
      warnAmberBg: "rgba(240, 184, 110, 0.15)",
      dangerRed: "#EC766A",
      dangerRedBg: "rgba(236, 118, 106, 0.15)",
      infoBlue: "#88B5D8",
      infoBlueBg: "rgba(136, 181, 216, 0.14)",
      pageEdge1: "#1D1510",
      pageEdge2: "#16100C",
      dockBg: "rgba(34, 25, 20, 0.88)",
      dockBorder: "rgba(226, 164, 94, 0.16)",
      iconMuted: "#BFA995",
    },
  },
  {
    id: "sakura",
    name: "Sakura",
    tagline: "Blush porcelain & rose",
    mode: "light",
    swatchBg: "#FBF4F6",
    ambient: ["rgba(217, 104, 138, 0.13)", "rgba(244, 180, 196, 0.16)", "rgba(251, 244, 246, 0)"],
    colors: {
      bg: "#FBF4F6",
      bgSubtle: "#F4E9ED",
      surface: "#FFFDFE",
      surfaceRaised: "#FFFFFF",
      border: "#EBDCE1",
      borderStrong: "#DEC7D0",
      divider: "#F2E4E9",
      text: "#2A1820",
      textSecondary: "#6E525D",
      textMuted: "#9C808B",
      textFaint: "#DAC6CE",
      pillBg: "#F3E6EB",
      todayBg: "#B9476E",
      todayText: "#FFF9FB",
      accent: "#C8507A",
      accentSoft: "rgba(200, 80, 122, 0.11)",
      paidGreen: "#2B8A68",
      checkGreen: "#C8507A",
      savedGreen: "#237356",
      paidGreenBg: "rgba(43, 138, 104, 0.10)",
      warnAmber: "#C47A1E",
      warnAmberBg: "#FDF5E8",
      dangerRed: "#C93756",
      dangerRedBg: "#FDECEF",
      infoBlue: "#5B6FA8",
      infoBlueBg: "#EEF1FA",
      pageEdge1: "#F6ECEF",
      pageEdge2: "#EDE0E5",
      dockBg: "rgba(255, 253, 254, 0.90)",
      dockBorder: "rgba(185, 71, 110, 0.12)",
      iconMuted: "#6E525D",
    },
  },
  {
    id: "synthwave",
    name: "Velvet",
    tagline: "Plum dusk & orchid",
    mode: "dark",
    swatchBg: "#0F0817",
    ambient: ["rgba(244, 114, 182, 0.18)", "rgba(167, 139, 250, 0.15)", "rgba(15, 8, 23, 0)"],
    colors: {
      bg: "#0F0817",
      bgSubtle: "#170D23",
      surface: "#1E122C",
      surfaceRaised: "#29183B",
      border: "#34204A",
      borderStrong: "#482E66",
      divider: "#2B1A3D",
      text: "#FAF2FF",
      textSecondary: "#C5AFDC",
      textMuted: "#8F74AD",
      textFaint: "#4D3469",
      pillBg: "#29193B",
      todayBg: "#F472B6",
      todayText: "#1A0514",
      accent: "#F472B6",
      accentSoft: "rgba(244, 114, 182, 0.18)",
      paidGreen: "#4ADE80",
      checkGreen: "#C084FC",
      savedGreen: "#4ADE80",
      paidGreenBg: "rgba(74, 222, 128, 0.14)",
      warnAmber: "#FBBF24",
      warnAmberBg: "rgba(251, 191, 36, 0.14)",
      dangerRed: "#FB7185",
      dangerRedBg: "rgba(251, 113, 133, 0.16)",
      infoBlue: "#A78BFA",
      infoBlueBg: "rgba(167, 139, 250, 0.16)",
      pageEdge1: "#190F25",
      pageEdge2: "#130B1D",
      dockBg: "rgba(30, 18, 44, 0.88)",
      dockBorder: "rgba(244, 114, 182, 0.18)",
      iconMuted: "#C5AFDC",
    },
  },
  {
    id: "ocean",
    name: "Abyss",
    tagline: "Deep teal & seafoam",
    mode: "dark",
    swatchBg: "#061216",
    ambient: ["rgba(45, 212, 191, 0.16)", "rgba(56, 189, 248, 0.10)", "rgba(6, 18, 22, 0)"],
    colors: {
      bg: "#061216",
      bgSubtle: "#0B1B21",
      surface: "#0F242B",
      surfaceRaised: "#153039",
      border: "#1D3E49",
      borderStrong: "#295462",
      divider: "#16333D",
      text: "#EBF9F9",
      textSecondary: "#8FC0C4",
      textMuted: "#5B9097",
      textFaint: "#2C545B",
      pillBg: "#15313A",
      todayBg: "#2DD4BF",
      todayText: "#041618",
      accent: "#2DD4BF",
      accentSoft: "rgba(45, 212, 191, 0.16)",
      paidGreen: "#2DD4BF",
      checkGreen: "#2DD4BF",
      savedGreen: "#5EEAD4",
      paidGreenBg: "rgba(45, 212, 191, 0.14)",
      warnAmber: "#FBBF24",
      warnAmberBg: "rgba(251, 191, 36, 0.14)",
      dangerRed: "#FB7185",
      dangerRedBg: "rgba(251, 113, 133, 0.14)",
      infoBlue: "#38BDF8",
      infoBlueBg: "rgba(56, 189, 248, 0.14)",
      pageEdge1: "#0C1F25",
      pageEdge2: "#09171C",
      dockBg: "rgba(15, 36, 43, 0.88)",
      dockBorder: "rgba(45, 212, 191, 0.16)",
      iconMuted: "#8FC0C4",
    },
  },
];

export const THEME_MAP: Record<ThemeId, ThemeDefinition> = Object.fromEntries(
  THEMES.map((t) => [t.id, t]),
) as Record<ThemeId, ThemeDefinition>;

export function getThemeDefinition(id: string | null | undefined): ThemeDefinition {
  if (id && id in THEME_MAP) return THEME_MAP[id as ThemeId];
  return THEME_MAP.obsidian;
}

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
          : "0 14px 30px rgba(0, 0, 0, 0.06), 0 2px 6px rgba(0, 0, 0, 0.03)",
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
          ? "0 0 0 0.75px rgba(255, 255, 255, 0.11), 0 14px 36px rgba(0, 0, 0, 0.52)"
          : "0 0 0 0.75px rgba(0, 0, 0, 0.07), 0 8px 24px rgba(0, 0, 0, 0.08)",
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
