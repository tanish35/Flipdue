import { loadFont } from "@remotion/google-fonts/PlusJakartaSans";

export const { fontFamily: SANS } = loadFont("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});

export const COLORS = {
  // Light paper palette (Cadence app DNA)
  bg: "#FDFDFD",
  warmDesk: "#F6F5F2",
  surface: "#FFFFFF",
  border: "#ECECEE",
  borderStrong: "#DCDCE0",
  text: "#0E0E10",
  textSecondary: "#6B7280",
  textMuted: "#A1A1AA",
  pillBg: "#F2F2F4",

  // Dark keynote palette (Apple announcement contrast)
  darkBg: "#09090B",
  darkSurface: "rgba(255, 255, 255, 0.045)",
  darkBorder: "rgba(255, 255, 255, 0.11)",
  darkText: "#FAFAFA",
  darkMuted: "#A1A1AA",

  // Accents
  todayBg: "#111113",
  paidGreen: "#16A34A",
  checkGreen: "#2BB08A",
  paidGreenBg: "#ECFDF5",
  accentBlue: "#3B82F6",
  accentOrange: "#F38020",
  accentRed: "#EF4444",
};

export const TRANSITION_FRAMES = 18;
