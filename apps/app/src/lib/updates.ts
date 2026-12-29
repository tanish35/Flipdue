import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import { isNewerVersion } from "@cadence/shared";
import { isTauriEnvironment } from "./storage";

const current: string = require("../../app.json").expo.version;
const ANDROID_MANIFEST = "https://github.com/tanish35/Flipdue/releases/latest/download/android.json";
const AUTO_CHECK_KEY = "flipdue_auto_check_updates";

export type InstallResult = "installing" | "permission";

export interface AppUpdate {
  version: string;
  install: () => Promise<InstallResult>;
}

interface Apk {
  url: string;
  sha256: string;
}

interface Installer {
  abi(): string;
  installUpdate(url: string, sha256: string): Promise<InstallResult>;
}

const listeners = new Set<(enabled: boolean) => void>();

export function getInstalledVersion(): string {
  return current;
}

/** True on installed native apps (Android, iOS, macOS, Windows); false in browser. */
export function isNativeApp(): boolean {
  return Platform.OS === "android" || Platform.OS === "ios" || isTauriEnvironment();
}

export function canSelfUpdate(): boolean {
  return Platform.OS === "android" || (Platform.OS === "web" && isTauriEnvironment());
}

export async function getAutoCheckUpdates(): Promise<boolean> {
  try {
    const raw =
      Platform.OS === "web" && typeof window !== "undefined"
        ? window.localStorage.getItem(AUTO_CHECK_KEY)
        : await AsyncStorage.getItem(AUTO_CHECK_KEY);
    // Default ON so installed apps check for updates unless the user turns it off.
    if (raw === "0" || raw === "false") return false;
    return true;
  } catch {
    return true;
  }
}

export async function setAutoCheckUpdates(enabled: boolean): Promise<void> {
  try {
    const val = enabled ? "1" : "0";
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.localStorage.setItem(AUTO_CHECK_KEY, val);
    } else {
      await AsyncStorage.setItem(AUTO_CHECK_KEY, val);
    }
  } catch {
    // ignore storage failures
  }
  for (const fn of listeners) fn(enabled);
}

export function onAutoCheckUpdatesChange(listener: (enabled: boolean) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The newer version on offer, or null. The web app is always current. */
export async function checkForUpdate(): Promise<AppUpdate | null> {
  if (Platform.OS === "android") {
    const native = requireOptionalNativeModule<Installer>("FlipdueScan");
    if (!native) return null;
    const response = await fetch(ANDROID_MANIFEST);
    if (!response.ok) return null;
    const latest = (await response.json()) as { version: string; apks: Record<string, Apk> };
    if (!isNewerVersion(latest.version, current)) return null;
    const apk = latest.apks[native.abi()] ?? latest.apks.universal;
    if (!apk) return null;
    return { version: latest.version, install: () => native.installUpdate(apk.url, apk.sha256) };
  }
  if (Platform.OS === "web" && isTauriEnvironment()) {
    const invoke = (window as any).__TAURI__?.core?.invoke;
    if (!invoke) return null;
    const version: string | null = await invoke("check_update");
    if (!version) return null;
    return { version, install: () => invoke("install_update").then(() => "installing" as const) };
  }
  return null;
}
