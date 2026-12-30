#!/bin/bash
# Releases the apps. The version comes from apps/app/app.json.
#
#   scripts/release.sh build     builds the APKs and Mac app, and uploads them to a draft release
#   gh workflow run windows.yml --ref <branch> -f tag=v<version>    adds the Windows installers
#   scripts/release.sh publish   signs the Windows installer, writes the update feeds, publishes
#
# The signing keys live in ~/.flipdue-keys and are never committed. Losing them means
# installed apps can no longer be updated, so keep a backup.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
KEYS="${FLIPDUE_KEYS:-$HOME/.flipdue-keys}"
VERSION="$(node -p 'require("./apps/app/app.json").expo.version')"
TAG="v$VERSION"
URL="https://github.com/tanish35/Flipdue/releases/download/$TAG"
OUT="$ROOT/releases/$TAG"
BUNDLE="apps/desktop/src-tauri/target/release/bundle"
PASSWORD="$(cat "$KEYS/password")"

sha() { shasum -a 256 "$1" | cut -d' ' -f1; }

build() {
  rm -rf "$OUT" && mkdir -p "$OUT"
  pnpm build:web
  # The promo video is streamed from the website, not packed into the apps.
  rm apps/app/dist/flipdue-launch.mp4

  TAURI_SIGNING_PRIVATE_KEY="$(cat "$KEYS/updater.key")" TAURI_SIGNING_PRIVATE_KEY_PASSWORD="$PASSWORD" \
    pnpm --filter @cadence/desktop exec tauri build --bundles app,dmg --config '{"bundle":{"createUpdaterArtifacts":true}}'
  cp "$BUNDLE/dmg/Flipdue_${VERSION}_aarch64.dmg" "$OUT/Flipdue.dmg"
  cp "$BUNDLE/macos/Flipdue.app.tar.gz" "$BUNDLE/macos/Flipdue.app.tar.gz.sig" "$OUT/"

  (cd apps/app && npx expo prebuild -p android --no-install)
  (cd apps/app/android && FLIPDUE_KEYSTORE="$KEYS/android-release.keystore" FLIPDUE_KEYSTORE_PASSWORD="$PASSWORD" \
    ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}" ./gradlew assembleRelease)
  local apks=apps/app/android/app/build/outputs/apk/release
  cp "$apks/app-arm64-v8a-release.apk" "$OUT/Flipdue-arm64.apk"
  cp "$apks/app-armeabi-v7a-release.apk" "$OUT/Flipdue-armv7.apk"
  cp "$apks/app-universal-release.apk" "$OUT/Flipdue-universal.apk"

  gh release view "$TAG" >/dev/null 2>&1 ||
    gh release create "$TAG" --draft --title "Flipdue $VERSION" --target "$(git rev-parse HEAD)" \
      --notes "## What's new in Flipdue $VERSION

- **Documents**: track your passport, licence, warranty and anything else that expires, and get reminded in time. It's in the List tab.
- **Payment alerts (Android, early)**: optionally spot upcoming charges, price changes and new autopays from your notifications. Turn it on in Settings. Everything is read on your phone.
- **Auto-settle (Android, early)**: money received that matches a household member's share can be marked paid with one tap.
- New categories: Rent, Loan EMI, Insurance, Investment and Domains.

### Downloads
- **Android**: most phones want \`Flipdue-arm64.apk\`. Older 32-bit phones use \`Flipdue-armv7.apk\`. \`Flipdue-universal.apk\` runs on both.
- **Mac** (Apple silicon): \`Flipdue.dmg\` (ad-hoc signed; run \`xattr -cr /Applications/Flipdue.app\` if Gatekeeper prompts)
- **Windows**: unchanged (remains on \`v2.0.1\`)."
  gh release upload "$TAG" "$OUT"/* --clobber
}

publish() {
  local win="$OUT/windows"
  rm -rf "$win" && mkdir -p "$win"
  # Windows installers are only there if windows.yml was run; without them Windows isn't offered an update.
  if gh release download "$TAG" -D "$win" -p "Flipdue_${VERSION}_x64-setup.exe" -p "Flipdue_${VERSION}_x64_en-US.msi" 2>/dev/null; then
    cp "$win/Flipdue_${VERSION}_x64-setup.exe" "$OUT/Flipdue-setup.exe"
    cp "$win/Flipdue_${VERSION}_x64_en-US.msi" "$OUT/Flipdue.msi"
    pnpm --filter @cadence/desktop exec tauri signer sign -f "$KEYS/updater.key" -p "$PASSWORD" "$OUT/Flipdue-setup.exe"
  fi

  node - "$VERSION" "$URL" "$OUT" <<'JS'
const { existsSync, readFileSync, writeFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const [version, url, out] = process.argv.slice(2);
const read = (name) => readFileSync(`${out}/${name}`);
const desktop = (file, sig) => ({ url: `${url}/${file}`, signature: read(sig).toString().trim() });
const apk = (file) => ({ url: `${url}/${file}`, sha256: createHash("sha256").update(read(file)).digest("hex") });

writeFileSync(`${out}/latest.json`, JSON.stringify({
  version,
  pub_date: new Date().toISOString(),
  platforms: {
    "darwin-aarch64": desktop("Flipdue.app.tar.gz", "Flipdue.app.tar.gz.sig"),
    ...(existsSync(`${out}/Flipdue-setup.exe`) && {
      "windows-x86_64": desktop("Flipdue-setup.exe", "Flipdue-setup.exe.sig"),
    }),
  },
}, null, 2));
writeFileSync(`${out}/android.json`, JSON.stringify({
  version,
  apks: {
    "arm64-v8a": apk("Flipdue-arm64.apk"),
    "armeabi-v7a": apk("Flipdue-armv7.apk"),
    universal: apk("Flipdue-universal.apk"),
  },
}, null, 2));
JS

  (
    cd "$OUT"
    shopt -s nullglob
    shasum -a 256 *.apk *.dmg *.exe *.msi > SHA256SUMS.txt
  )
  local extra=("$OUT"/latest.json "$OUT"/android.json "$OUT"/SHA256SUMS.txt)
  if [ -f "$OUT/Flipdue-setup.exe" ]; then
    extra+=("$OUT"/Flipdue-setup.exe "$OUT"/Flipdue.msi)
  fi
  gh release upload "$TAG" "${extra[@]}" --clobber
  if [ -f "$OUT/Flipdue-setup.exe" ]; then
    gh release delete-asset "$TAG" "Flipdue_${VERSION}_x64-setup.exe" -y
    gh release delete-asset "$TAG" "Flipdue_${VERSION}_x64_en-US.msi" -y
  fi
  gh release edit "$TAG" --draft=false --latest
  echo "Published $TAG. Homebrew cask sha256: $(sha "$OUT/Flipdue.dmg")"
}

case "${1:-}" in
  build) build ;;
  publish) publish ;;
  *) echo "usage: scripts/release.sh build|publish" >&2; exit 1 ;;
esac
