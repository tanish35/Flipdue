import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import { isNewerVersion } from "@cadence/shared";
import { isTauriEnvironment } from "./storage";

const current: string = require("../../app.json").expo.version;
const ANDROID_MANIFEST = "https://github.com/tanish35/Flipdue/releases/latest/download/android.json";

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
