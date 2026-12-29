const { withAppBuildGradle, withGradleProperties } = require("expo/config-plugins");

// Keeps the downloads small: unused code and resources are stripped, native libraries are
// compressed, and only the two processor types real phones use are built.
const PROPERTIES = {
  "android.enableProguardInReleaseBuilds": "true",
  "android.enableShrinkResourcesInReleaseBuilds": "true",
  "expo.useLegacyPackaging": "true",
  reactNativeArchitectures: "armeabi-v7a,arm64-v8a",
  // Some libraries ship emulator-only (x86) code that would otherwise land in the universal APK.
  "android.packagingOptions.excludes": "lib/x86/**,lib/x86_64/**",
};

// One APK per processor type, plus a universal one holding both.
const SPLITS = `    splits {
        abi {
            enable true
            reset()
            include 'arm64-v8a', 'armeabi-v7a'
            universalApk true
        }
    }
    signingConfigs {`;

// Release builds are signed with the private key named by these environment variables, and
// fall back to the debug key without them. The android folder is generated, so this lives here.
const SIGNING = `signingConfigs {
        if (System.getenv('FLIPDUE_KEYSTORE')) {
            release {
                storeFile file(System.getenv('FLIPDUE_KEYSTORE'))
                storePassword System.getenv('FLIPDUE_KEYSTORE_PASSWORD')
                keyAlias 'flipdue'
                keyPassword System.getenv('FLIPDUE_KEYSTORE_PASSWORD')
            }
        }`;

const withBuild = (config) =>
  withAppBuildGradle(config, (gradle) => {
    let text = gradle.modResults.contents;
    if (!text.includes("FLIPDUE_KEYSTORE")) {
      const release = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
      if (!/signingConfigs\s*\{/.test(text) || !release.test(text)) throw new Error("release-signing: build.gradle changed shape");
      text = text
        .replace(release, "$1signingConfig System.getenv('FLIPDUE_KEYSTORE') ? signingConfigs.release : signingConfigs.debug")
        .replace(/signingConfigs\s*\{/, SIGNING);
    }
    if (!text.includes("universalApk")) text = text.replace("    signingConfigs {", SPLITS);
    gradle.modResults.contents = text;
    return gradle;
  });

module.exports = (config) =>
  withGradleProperties(withBuild(config), (properties) => {
    const kept = properties.modResults.filter((item) => !(item.type === "property" && item.key in PROPERTIES));
    const ours = Object.entries(PROPERTIES).map(([key, value]) => ({ type: "property", key, value }));
    properties.modResults = [...kept, ...ours];
    return properties;
  });
