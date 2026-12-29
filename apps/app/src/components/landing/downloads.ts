const VERSION = "2.0.0";
const BASE = `https://github.com/tanish35/Flipdue/releases/download/v${VERSION}`;

/** Direct file links, so a click downloads without visiting GitHub. */
export const DOWNLOADS = {
  android: `${BASE}/Flipdue_${VERSION}.apk`,
  mac: `${BASE}/Flipdue_${VERSION}_aarch64.dmg`,
  windows: `${BASE}/Flipdue_${VERSION}_x64-setup.exe`,
  windowsMsi: `${BASE}/Flipdue_${VERSION}_x64_en-US.msi`,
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
