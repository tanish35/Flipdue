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
  | "ocean"
  | "bleach"
  | "jjk"
  | "black-clover"
  | "tbhx"
  | "chainsaw";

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
  group: "classic" | "anime";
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
    group: "classic",
    swatchBg: "#09090B",
    ambient: ["rgba(52, 211, 153, 0.08)", "rgba(59, 130, 246, 0.05)", "rgba(9, 9, 11, 0)"],
    colors: DARK_COLORS,
  },
  {
    id: "paper",
    name: "Paper",
    tagline: "Crisp gallery desk",
    mode: "light",
    group: "classic",
    swatchBg: "#F8F8F7",
    ambient: ["rgba(16, 185, 129, 0.07)", "rgba(99, 102, 241, 0.05)", "rgba(248, 248, 247, 0)"],
    colors: LIGHT_COLORS,
  },
  {
    id: "midnight",
    name: "Midnight",
    tagline: "Indigo sky & frost",
    mode: "dark",
    group: "classic",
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
    group: "classic",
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
    group: "classic",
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
    group: "classic",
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
    group: "classic",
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
    group: "classic",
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
  // ── Anime Collection ──────────────────────────────────────────────
  {
    id: "bleach",
    name: "Bleach",
    tagline: "Crimson slash & reishi",
    mode: "dark",
    group: "anime",
    swatchBg: "#0A0608",
    ambient: ["rgba(225, 29, 72, 0.18)", "rgba(56, 189, 248, 0.11)", "rgba(10, 6, 8, 0)"],
    colors: {
      bg: "#0A0608",
      bgSubtle: "#120B0E",
      surface: "#170E12",
      surfaceRaised: "#211419",
      border: "#2F1D24",
      borderStrong: "#442833",
      divider: "#26161C",
      text: "#F7F3F4",
      textSecondary: "#BFA9B0",
      textMuted: "#8A717A",
      textFaint: "#473039",
      pillBg: "#24151B",
      todayBg: "#F43F5E",
      todayText: "#120408",
      accent: "#F43F5E",
      accentSoft: "rgba(244, 63, 94, 0.18)",
      paidGreen: "#38BDF8",
      checkGreen: "#38BDF8",
      savedGreen: "#7DD3FC",
      paidGreenBg: "rgba(56, 189, 248, 0.14)",
      warnAmber: "#FBBF24",
      warnAmberBg: "rgba(251, 191, 36, 0.14)",
      dangerRed: "#FB7185",
      dangerRedBg: "rgba(251, 113, 133, 0.16)",
      infoBlue: "#38BDF8",
      infoBlueBg: "rgba(56, 189, 248, 0.14)",
      pageEdge1: "#140B0F",
      pageEdge2: "#0E080B",
      dockBg: "rgba(23, 14, 18, 0.90)",
      dockBorder: "rgba(244, 63, 94, 0.22)",
      iconMuted: "#BFA9B0",
    },
  },
  {
    id: "jjk",
    name: "JJK",
    tagline: "Cursed cyan & void",
    mode: "dark",
    group: "anime",
    swatchBg: "#050711",
    ambient: ["rgba(56, 189, 248, 0.20)", "rgba(139, 92, 246, 0.16)", "rgba(5, 7, 17, 0)"],
    colors: {
      bg: "#050711",
      bgSubtle: "#0B0E20",
      surface: "#10142C",
      surfaceRaised: "#181E40",
      border: "#222B56",
      borderStrong: "#313D75",
      divider: "#1B2246",
      text: "#F0F5FF",
      textSecondary: "#9AAAD4",
      textMuted: "#687AA8",
      textFaint: "#34416A",
      pillBg: "#182042",
      todayBg: "#38BDF8",
      todayText: "#041222",
      accent: "#38BDF8",
      accentSoft: "rgba(56, 189, 248, 0.18)",
      paidGreen: "#2DD4BF",
      checkGreen: "#A78BFA",
      savedGreen: "#5EEAD4",
      paidGreenBg: "rgba(45, 212, 191, 0.14)",
      warnAmber: "#FBBF24",
      warnAmberBg: "rgba(251, 191, 36, 0.14)",
      dangerRed: "#F43F5E",
      dangerRedBg: "rgba(244, 63, 94, 0.16)",
      infoBlue: "#818CF8",
      infoBlueBg: "rgba(129, 140, 248, 0.16)",
      pageEdge1: "#0D1126",
      pageEdge2: "#090C1C",
      dockBg: "rgba(16, 20, 44, 0.90)",
      dockBorder: "rgba(56, 189, 248, 0.22)",
      iconMuted: "#9AAAD4",
    },
  },
  {
    id: "black-clover",
    name: "Black Clover",
    tagline: "Anti-magic red & gold",
    mode: "dark",
    group: "anime",
    swatchBg: "#0B0807",
    ambient: ["rgba(220, 38, 38, 0.19)", "rgba(234, 179, 8, 0.12)", "rgba(11, 8, 7, 0)"],
    colors: {
      bg: "#0B0807",
      bgSubtle: "#140E0C",
      surface: "#1B1310",
      surfaceRaised: "#261B17",
      border: "#36251F",
      borderStrong: "#4A332A",
      divider: "#2B1D18",
      text: "#F7F1EB",
      textSecondary: "#C4AEA2",
      textMuted: "#8F786C",
      textFaint: "#4B3830",
      pillBg: "#281B17",
      todayBg: "#EF4444",
      todayText: "#160404",
      accent: "#EF4444",
      accentSoft: "rgba(239, 68, 68, 0.18)",
      paidGreen: "#EAB308",
      checkGreen: "#EAB308",
      savedGreen: "#FACC15",
      paidGreenBg: "rgba(234, 179, 8, 0.14)",
      warnAmber: "#F59E0B",
      warnAmberBg: "rgba(245, 158, 11, 0.15)",
      dangerRed: "#F87171",
      dangerRedBg: "rgba(248, 113, 113, 0.16)",
      infoBlue: "#FBBF24",
      infoBlueBg: "rgba(251, 191, 36, 0.14)",
      pageEdge1: "#16100D",
      pageEdge2: "#100B09",
      dockBg: "rgba(27, 19, 16, 0.90)",
      dockBorder: "rgba(239, 68, 68, 0.20)",
      iconMuted: "#C4AEA2",
    },
  },
  {
    id: "tbhx",
    name: "TBHX",
    tagline: "Hero spotlight & cyan",
    mode: "dark",
    group: "anime",
    swatchBg: "#070A0F",
    ambient: ["rgba(34, 211, 238, 0.20)", "rgba(250, 204, 21, 0.14)", "rgba(7, 10, 15, 0)"],
    colors: {
      bg: "#070A0F",
      bgSubtle: "#0D121B",
      surface: "#121926",
      surfaceRaised: "#192336",
      border: "#23324A",
      borderStrong: "#314666",
      divider: "#1C283C",
      text: "#F5FAFF",
      textSecondary: "#9CB6CE",
      textMuted: "#6B86A0",
      textFaint: "#364A61",
      pillBg: "#1A2538",
      todayBg: "#FACC15",
      todayText: "#111004",
      accent: "#22D3EE",
      accentSoft: "rgba(34, 211, 238, 0.18)",
      paidGreen: "#22D3EE",
      checkGreen: "#FACC15",
      savedGreen: "#67E8F9",
      paidGreenBg: "rgba(34, 211, 238, 0.14)",
      warnAmber: "#FACC15",
      warnAmberBg: "rgba(250, 204, 21, 0.14)",
      dangerRed: "#FB7185",
      dangerRedBg: "rgba(251, 113, 133, 0.15)",
      infoBlue: "#22D3EE",
      infoBlueBg: "rgba(34, 211, 238, 0.14)",
      pageEdge1: "#0F1521",
      pageEdge2: "#0B1019",
      dockBg: "rgba(18, 25, 38, 0.90)",
      dockBorder: "rgba(250, 204, 21, 0.22)",
      iconMuted: "#9CB6CE",
    },
  },
  {
    id: "chainsaw",
    name: "Chainsaw Man",
    tagline: "Hazard orange & blood",
    mode: "dark",
    group: "anime",
    swatchBg: "#0C0908",
    ambient: ["rgba(255, 90, 31, 0.22)", "rgba(220, 38, 38, 0.14)", "rgba(12, 9, 8, 0)"],
    colors: {
      bg: "#0C0908",
      bgSubtle: "#16100D",
      surface: "#1D1411",
      surfaceRaised: "#291C17",
      border: "#3B2820",
      borderStrong: "#52372C",
      divider: "#2E1F19",
      text: "#FFF5EC",
      textSecondary: "#CCB1A2",
      textMuted: "#967969",
      textFaint: "#513A2F",
      pillBg: "#2B1E18",
      todayBg: "#FF5A1F",
      todayText: "#160702",
      accent: "#FF5A1F",
      accentSoft: "rgba(255, 90, 31, 0.20)",
      paidGreen: "#4ADE80",
      checkGreen: "#FF8A4C",
      savedGreen: "#86EFAC",
      paidGreenBg: "rgba(74, 222, 128, 0.14)",
      warnAmber: "#FBBF24",
      warnAmberBg: "rgba(251, 191, 36, 0.15)",
      dangerRed: "#EF4444",
      dangerRedBg: "rgba(239, 68, 68, 0.18)",
      infoBlue: "#FB923C",
      infoBlueBg: "rgba(251, 146, 60, 0.15)",
      pageEdge1: "#18110E",
      pageEdge2: "#110C0A",
      dockBg: "rgba(29, 20, 17, 0.90)",
      dockBorder: "rgba(255, 90, 31, 0.24)",
      iconMuted: "#CCB1A2",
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
