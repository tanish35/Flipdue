import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import { DARK_COLORS, LIGHT_COLORS, getShadows, type ThemeColors, type ThemeMode } from "../theme";

const THEME_STORAGE_KEY = "flipdue_theme_mode";

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  shadows: ReturnType<typeof getShadows>;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: "dark",
  isDark: true,
  colors: DARK_COLORS,
  shadows: getShadows(true),
  setMode: () => undefined,
  toggleMode: () => undefined,
});

function readInitialWebTheme(): ThemeMode {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      // ignore
    }
  }
  // Dark mode is the default
  return "dark";
}

function syncWebDocumentTheme(mode: ThemeMode) {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const bg = mode === "dark" ? DARK_COLORS.bg : LIGHT_COLORS.bg;
  document.documentElement.setAttribute("data-theme", mode);
  document.documentElement.style.colorScheme = mode;
  document.documentElement.style.backgroundColor = bg;
  if (document.body) {
    document.body.style.backgroundColor = bg;
    document.body.style.color = mode === "dark" ? DARK_COLORS.text : LIGHT_COLORS.text;
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readInitialWebTheme);

  // Sync native AsyncStorage on mount
  useEffect(() => {
    if (Platform.OS === "web") {
      syncWebDocumentTheme(mode);
      return;
    }
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === "light" || saved === "dark") setModeState(saved);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    syncWebDocumentTheme(mode);
  }, [mode]);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    try {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } else {
        void AsyncStorage.setItem(THEME_STORAGE_KEY, next);
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      try {
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        } else {
          void AsyncStorage.setItem(THEME_STORAGE_KEY, next);
        }
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = mode === "dark";
    return {
      mode,
      isDark,
      colors: isDark ? DARK_COLORS : LIGHT_COLORS,
      shadows: getShadows(isDark),
      setMode,
      toggleMode,
    };
  }, [mode, setMode, toggleMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
