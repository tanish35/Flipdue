// Always the newest release, so these never need editing for a new version.
const BASE = "https://github.com/tanish35/Flipdue/releases/latest/download";

/** Direct file links, so a click downloads without visiting GitHub. */
export const DOWNLOADS = {
  // Nearly every phone from the last several years is 64-bit; the universal APK covers the rest.
  android: `${BASE}/Flipdue-arm64.apk`,
  androidUniversal: `${BASE}/Flipdue-universal.apk`,
  // Obtainium takes a repo and installs from its releases. The https redirect also works where custom schemes are stripped.
  obtainium: "https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/tanish35/Flipdue",
  mac: `${BASE}/Flipdue.dmg`,
  windows: `${BASE}/Flipdue-setup.exe`,
  windowsMsi: `${BASE}/Flipdue.msi`,
};

export type VisitorPlatform = "android" | "ios" | "mac" | "windows" | "other";

export function visitorPlatform(): VisitorPlatform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent ?? "";
  if (/android/i.test(ua)) return "android";
  // iPadOS reports itself as a Mac, but has a touch screen.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/macintosh/i.test(ua)) return "mac";
  if (/windows/i.test(ua)) return "windows";
  return "other";
}
