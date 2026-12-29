import { Platform } from "react-native";

export type WallpaperPresetId =
  | "aurora"
  | "sunset"
  | "dusk"
  | "mist"
  | "ember"
  | "grid"
  | "bleach-slash"
  | "jjk-domain"
  | "clover-grimoire"
  | "tbhx-spotlight"
  | "chainsaw-hazard";
export type WallpaperBlur = "off" | "soft" | "strong";

export interface WallpaperConfig {
  kind: "none" | "preset" | "custom";
  presetId?: WallpaperPresetId;
  /** Data URL on web/desktop, or file:// URI inside documentDirectory on Android/iOS. */
  customUri?: string | null;
  /** 0..80 overlay opacity percentage so text stays readable. */
  dim: number;
  blur: WallpaperBlur;
  /** Subtle frosted translucency on dock, sidebar, and cards. */
  glass: boolean;
}

export const DEFAULT_WALLPAPER: WallpaperConfig = {
  kind: "none",
  presetId: "aurora",
  customUri: null,
  dim: 40,
  blur: "off",
  glass: true,
};

export type AnimeArtworkId = "slash" | "domain" | "grimoire" | "spotlight" | "hazard";

export interface WallpaperPreset {
  id: WallpaperPresetId;
  name: string;
  group: "gradient" | "anime";
  base: string;
  /** Three atmospheric radial mesh orbs (color, cx%, cy%, r%). */
  orbs: Array<{ color: string; cx: number; cy: number; r: number }>;
  /** Optional subtle architectural dot-matrix pattern. */
  dots?: string;
  /** Optional bespoke stylized SVG artwork layer for anime themes. */
  artwork?: AnimeArtworkId;
  accent?: string;
  accent2?: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: "bleach-slash",
    name: "Bleach",
    group: "anime",
    base: "#090507",
    accent: "#F43F5E",
    accent2: "#38BDF8",
    artwork: "slash",
    orbs: [
      { color: "#E11D48", cx: 24, cy: 22, r: 58 },
      { color: "#0EA5E9", cx: 82, cy: 78, r: 48 },
      { color: "#4C0519", cx: 55, cy: 50, r: 64 },
    ],
  },
  {
    id: "jjk-domain",
    name: "JJK",
    group: "anime",
    base: "#040612",
    accent: "#38BDF8",
    accent2: "#8B5CF6",
    artwork: "domain",
    orbs: [
      { color: "#2563EB", cx: 50, cy: 36, r: 52 },
      { color: "#7C3AED", cx: 78, cy: 68, r: 54 },
      { color: "#06B6D4", cx: 22, cy: 24, r: 44 },
    ],
  },
  {
    id: "clover-grimoire",
    name: "Black Clover",
    group: "anime",
    base: "#0B0606",
    accent: "#EF4444",
    accent2: "#EAB308",
    artwork: "grimoire",
    orbs: [
      { color: "#B91C1C", cx: 28, cy: 30, r: 58 },
      { color: "#CA8A04", cx: 82, cy: 18, r: 42 },
      { color: "#450A0A", cx: 58, cy: 86, r: 62 },
    ],
  },
  {
    id: "tbhx-spotlight",
    name: "TBHX",
    group: "anime",
    base: "#060910",
    accent: "#22D3EE",
    accent2: "#FACC15",
    artwork: "spotlight",
    orbs: [
      { color: "#06B6D4", cx: 20, cy: 18, r: 52 },
      { color: "#EAB308", cx: 82, cy: 20, r: 46 },
      { color: "#1D4ED8", cx: 50, cy: 90, r: 58 },
    ],
  },
  {
    id: "chainsaw-hazard",
    name: "Chainsaw",
    group: "anime",
    base: "#0C0806",
    accent: "#FF5A1F",
    accent2: "#DC2626",
    artwork: "hazard",
    dots: "rgba(255,90,31,0.16)",
    orbs: [
      { color: "#FF5A1F", cx: 22, cy: 24, r: 56 },
      { color: "#DC2626", cx: 84, cy: 76, r: 54 },
      { color: "#7C2D12", cx: 50, cy: 52, r: 60 },
    ],
  },
  {
    id: "aurora",
    name: "Aurora",
    group: "gradient",
    base: "#071419",
    orbs: [
      { color: "#10B981", cx: 18, cy: 14, r: 58 },
      { color: "#0EA5E9", cx: 82, cy: 24, r: 54 },
      { color: "#6366F1", cx: 52, cy: 92, r: 62 },
    ],
  },
  {
    id: "sunset",
    name: "Sunset",
    group: "gradient",
    base: "#1B0D18",
    orbs: [
      { color: "#F97316", cx: 20, cy: 18, r: 56 },
      { color: "#EC4899", cx: 78, cy: 32, r: 58 },
      { color: "#7C3AED", cx: 45, cy: 90, r: 64 },
    ],
  },
  {
    id: "dusk",
    name: "Dusk",
    group: "gradient",
    base: "#0A0C1B",
    orbs: [
      { color: "#4338CA", cx: 16, cy: 22, r: 60 },
      { color: "#0F766E", cx: 88, cy: 76, r: 56 },
      { color: "#9333EA", cx: 72, cy: 12, r: 48 },
    ],
  },
  {
    id: "mist",
    name: "Mist",
    group: "gradient",
    base: "#E9EEF2",
    orbs: [
      { color: "#A5F3FC", cx: 20, cy: 16, r: 60 },
      { color: "#DDD6FE", cx: 84, cy: 28, r: 58 },
      { color: "#FBCFE8", cx: 50, cy: 90, r: 60 },
    ],
  },
  {
    id: "ember",
    name: "Ember",
    group: "gradient",
    base: "#150908",
    orbs: [
      { color: "#DC2626", cx: 18, cy: 20, r: 54 },
      { color: "#D97706", cx: 82, cy: 26, r: 54 },
      { color: "#78350F", cx: 48, cy: 88, r: 62 },
    ],
  },
  {
    id: "grid",
    name: "Drafting",
    group: "gradient",
    base: "#0D0E12",
    orbs: [
      { color: "#34D399", cx: 50, cy: 0, r: 48 },
      { color: "#64748B", cx: 10, cy: 90, r: 44 },
      { color: "#3B82F6", cx: 90, cy: 85, r: 42 },
    ],
    dots: "rgba(255,255,255,0.14)",
  },
];

export function blurPxFor(blur: WallpaperBlur): number {
  if (blur === "soft") return 10;
  if (blur === "strong") return 24;
  return 0;
}

export function blurRadiusNative(blur: WallpaperBlur): number {
  if (blur === "soft") return 8;
  if (blur === "strong") return 20;
  return 0;
}

/**
 * Picks a custom wallpaper image across Web, macOS/Windows Tauri, Android, and iOS.
 * Returns a persistent URI/data URL, or null if the user cancelled.
 */
export async function pickCustomWallpaper(previousUri?: string | null): Promise<string | null> {
  if (Platform.OS === "web") {
    return pickWebWallpaper();
  }
  return pickNativeWallpaper(previousUri);
}

function pickWebWallpaper(): Promise<string | null> {
  if (typeof document === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.style.display = "none";

    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(value);
    };

    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return finish(null);
      const reader = new FileReader();
      reader.onerror = () => finish(null);
      reader.onload = () => {
        const src = typeof reader.result === "string" ? reader.result : null;
        if (!src) return finish(null);
        // Resize cleanly on canvas so high-res photos fit comfortably in localStorage.
        const img = new window.Image();
        img.onerror = () => finish(null);
        img.onload = () => {
          const maxDim = 1600;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) return finish(src);
          ctx.drawImage(img, 0, 0, w, h);
          try {
            const compressed = canvas.toDataURL("image/jpeg", 0.8);
            finish(compressed);
          } catch {
            finish(src);
          }
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    };

    input.oncancel = () => finish(null);
    document.body.appendChild(input);
    input.click();
  });
}

async function pickNativeWallpaper(previousUri?: string | null): Promise<string | null> {
  // Loaded dynamically so web bundles never touch native modules.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ImagePicker = require("expo-image-picker") as typeof import("expo-image-picker");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const FileSystem = require("expo-file-system") as typeof import("expo-file-system");

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: false,
    quality: 0.82,
  });

  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0]!;
  if (!asset.uri) return null;

  const docDir = FileSystem.documentDirectory;
  if (!docDir) return asset.uri;

  const dest = `${docDir}flipdue-wallpaper-${Date.now()}.jpg`;
  await FileSystem.copyAsync({ from: asset.uri, to: dest });

  // Clean up the old wallpaper file so storage never grows unbounded.
  if (previousUri && previousUri.startsWith(docDir) && previousUri !== dest) {
    FileSystem.deleteAsync(previousUri, { idempotent: true }).catch(() => undefined);
  }
  return dest;
}

export async function removeNativeWallpaperFile(uri?: string | null): Promise<void> {
  if (Platform.OS === "web" || !uri) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const FileSystem = require("expo-file-system") as typeof import("expo-file-system");
    if (FileSystem.documentDirectory && uri.startsWith(FileSystem.documentDirectory)) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    }
  } catch {
    // ignore cleanup failures
  }
}
