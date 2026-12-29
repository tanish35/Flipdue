import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import {
  THEMES,
  getShadows,
  getThemeDefinition,
  type ThemeColors,
  type ThemeDefinition,
  type ThemeId,
  type ThemeMode,
} from "../theme";
import { DEFAULT_WALLPAPER, removeNativeWallpaperFile, type WallpaperConfig } from "./wallpaper";

const THEME_MODE_KEY = "flipdue_theme_mode";
const THEME_ID_KEY = "flipdue_theme_id";
const WALLPAPER_KEY = "flipdue_wallpaper_v1";

interface ThemeContextValue {
  mode: ThemeMode;
  themeId: ThemeId;
  theme: ThemeDefinition;
  isDark: boolean;
  colors: ThemeColors;
  shadows: ReturnType<typeof getShadows>;
  wallpaper: WallpaperConfig;
  hasWallpaper: boolean;
  glassActive: boolean;
  setMode: (mode: ThemeMode) => void;
  setThemeId: (id: ThemeId) => void;
  toggleMode: () => void;
  updateWallpaper: (patch: Partial<WallpaperConfig>) => void;
  clearWallpaper: () => void;
}

const DEFAULT_THEME = getThemeDefinition("obsidian");

const ThemeContext = createContext<ThemeContextValue>({
  mode: "dark",
  themeId: "obsidian",
  theme: DEFAULT_THEME,
  isDark: true,
  colors: DEFAULT_THEME.colors,
  shadows: getShadows(true),
  wallpaper: DEFAULT_WALLPAPER,
  hasWallpaper: false,
  glassActive: false,
  setMode: () => undefined,
  setThemeId: () => undefined,
  toggleMode: () => undefined,
  updateWallpaper: () => undefined,
  clearWallpaper: () => undefined,
});

function readStorageSync(key: string): string | null {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return null;
}

function writeStorage(key: string, value: string): void {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.localStorage.setItem(key, value);
    } else {
      void AsyncStorage.setItem(key, value);
    }
  } catch {
    // ignore storage quota or private mode failures
  }
}

function readInitialThemeId(): ThemeId {
  const savedId = readStorageSync(THEME_ID_KEY);
  if (savedId && THEMES.some((t) => t.id === savedId)) return savedId as ThemeId;
  const savedMode = readStorageSync(THEME_MODE_KEY);
  if (savedMode === "light") return "paper";
  return "obsidian";
}

function parseWallpaper(raw: string | null): WallpaperConfig {
  if (!raw) return DEFAULT_WALLPAPER;
  try {
    const parsed = JSON.parse(raw) as Partial<WallpaperConfig>;
    return {
      kind: parsed.kind === "preset" || parsed.kind === "custom" ? parsed.kind : "none",
      presetId: parsed.presetId ?? "aurora",
      customUri: typeof parsed.customUri === "string" ? parsed.customUri : null,
      dim: typeof parsed.dim === "number" ? Math.max(0, Math.min(80, parsed.dim)) : 40,
      blur: parsed.blur === "soft" || parsed.blur === "strong" ? parsed.blur : "off",
      glass: typeof parsed.glass === "boolean" ? parsed.glass : true,
    };
  } catch {
    return DEFAULT_WALLPAPER;
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function syncWebDocumentTheme(theme: ThemeDefinition) {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", theme.mode);
  document.documentElement.setAttribute("data-theme-id", theme.id);
  document.documentElement.style.colorScheme = theme.mode;
  document.documentElement.style.backgroundColor = theme.colors.bg;
  if (document.body) {
    document.body.style.backgroundColor = theme.colors.bg;
    document.body.style.color = theme.colors.text;
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(readInitialThemeId);
  const [wallpaper, setWallpaper] = useState<WallpaperConfig>(() => parseWallpaper(readStorageSync(WALLPAPER_KEY)));

  const theme = useMemo(() => getThemeDefinition(themeId), [themeId]);

  useEffect(() => {
    if (Platform.OS === "web") {
      syncWebDocumentTheme(theme);
      return;
    }
    Promise.all([
      AsyncStorage.getItem(THEME_ID_KEY),
      AsyncStorage.getItem(THEME_MODE_KEY),
      AsyncStorage.getItem(WALLPAPER_KEY),
    ])
      .then(([savedId, savedMode, savedWallpaper]) => {
        if (savedId && THEMES.some((t) => t.id === savedId)) {
          setThemeIdState(savedId as ThemeId);
        } else if (savedMode === "light") {
          setThemeIdState("paper");
        }
        if (savedWallpaper) setWallpaper(parseWallpaper(savedWallpaper));
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    syncWebDocumentTheme(theme);
  }, [theme]);

  const setThemeId = useCallback((next: ThemeId) => {
    const def = getThemeDefinition(next);
    setThemeIdState(def.id);
    writeStorage(THEME_ID_KEY, def.id);
    writeStorage(THEME_MODE_KEY, def.mode);
  }, []);

  const setMode = useCallback(
    (next: ThemeMode) => {
      const current = getThemeDefinition(themeId);
      if (current.mode === next) return;
      // Preserve personality when flipping light/dark.
      setThemeId(next === "dark" ? "obsidian" : "paper");
    },
    [themeId, setThemeId],
  );

  const toggleMode = useCallback(() => {
    setThemeIdState((prev) => {
      const current = getThemeDefinition(prev);
      const nextId: ThemeId = current.mode === "dark" ? "paper" : "obsidian";
      const nextDef = getThemeDefinition(nextId);
      writeStorage(THEME_ID_KEY, nextDef.id);
      writeStorage(THEME_MODE_KEY, nextDef.mode);
      return nextDef.id;
    });
  }, []);

  const updateWallpaper = useCallback((patch: Partial<WallpaperConfig>) => {
    setWallpaper((prev) => {
      const next: WallpaperConfig = { ...prev, ...patch };
      writeStorage(WALLPAPER_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearWallpaper = useCallback(() => {
    setWallpaper((prev) => {
      if (prev.customUri) void removeNativeWallpaperFile(prev.customUri);
      const next: WallpaperConfig = { ...DEFAULT_WALLPAPER, dim: prev.dim, blur: prev.blur, glass: prev.glass };
      writeStorage(WALLPAPER_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = theme.mode === "dark";
    const hasWallpaper =
      (wallpaper.kind === "custom" && Boolean(wallpaper.customUri)) || wallpaper.kind === "preset";
    const glassActive = hasWallpaper && wallpaper.glass;

    // When a wallpaper + glass mode are active, gently soften card/surface colors
    // so the background breathes through without sacrificing readability.
    const colors: ThemeColors = glassActive
      ? {
          ...theme.colors,
          bgSubtle: hexToRgba(theme.colors.bgSubtle, isDark ? 0.68 : 0.72),
          surface: hexToRgba(theme.colors.surface, isDark ? 0.80 : 0.86),
          surfaceRaised: hexToRgba(theme.colors.surfaceRaised, isDark ? 0.90 : 0.94),
          pillBg: hexToRgba(theme.colors.pillBg, isDark ? 0.72 : 0.76),
          dockBg: hexToRgba(theme.colors.surface, isDark ? 0.72 : 0.78),
          dockBorder: isDark ? "rgba(255, 255, 255, 0.16)" : "rgba(0, 0, 0, 0.10)",
          pageEdge1: hexToRgba(theme.colors.pageEdge1, isDark ? 0.82 : 0.86),
          pageEdge2: hexToRgba(theme.colors.pageEdge2, isDark ? 0.82 : 0.86),
        }
      : theme.colors;

    return {
      mode: theme.mode,
      themeId: theme.id,
      theme,
      isDark,
      colors,
      shadows: getShadows(isDark),
      wallpaper,
      hasWallpaper,
      glassActive,
      setMode,
      setThemeId,
      toggleMode,
      updateWallpaper,
      clearWallpaper,
    };
  }, [theme, wallpaper, setMode, setThemeId, toggleMode, updateWallpaper, clearWallpaper]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
