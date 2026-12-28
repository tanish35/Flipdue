import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const TOKEN_KEY = "cadence_session_token";

export function isTauriEnvironment(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  return Boolean(
    (window as any).__TAURI_INTERNALS__ ||
      (window as any).__TAURI__ ||
      window.location.protocol === "tauri:" ||
      window.location.hostname === "tauri.localhost",
  );
}

export function usesBearerAuth(): boolean {
  return Platform.OS !== "web" || isTauriEnvironment();
}

export async function getStoredToken(): Promise<string | null> {
  if (!usesBearerAuth()) return null;
  try {
    if (Platform.OS === "web") return window.localStorage.getItem(TOKEN_KEY);
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setStoredToken(token: string | null): Promise<void> {
  if (!usesBearerAuth()) return;
  try {
    if (Platform.OS === "web") {
      if (token) window.localStorage.setItem(TOKEN_KEY, token);
      else window.localStorage.removeItem(TOKEN_KEY);
      return;
    }
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}
