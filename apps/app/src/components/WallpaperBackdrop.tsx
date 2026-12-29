import React from "react";
import { Image, Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../lib/themeContext";
import { WALLPAPER_PRESETS, blurPxFor, blurRadiusNative } from "../lib/wallpaper";
import { AnimeWallpaperArt } from "./AnimeWallpaperArt";

/**
 * Full-bleed atmospheric backdrop rendered behind the workspace.
 * Switches cleanly between portrait (mobile) and landscape (desktop/wide) anime artwork.
 */
export function WallpaperBackdrop() {
  const { theme, wallpaper, isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const isWide = width >= height || width >= 760;

  const preset =
    wallpaper.kind === "preset"
      ? WALLPAPER_PRESETS.find((p) => p.id === wallpaper.presetId) ?? WALLPAPER_PRESETS[0]!
      : null;

  const dimAlpha = Math.max(0, Math.min(0.82, wallpaper.dim / 100));
  const dimColor = isDark ? `rgba(5, 5, 10, ${dimAlpha.toFixed(2)})` : `rgba(255, 255, 255, ${dimAlpha.toFixed(2)})`;
  const webBlur = blurPxFor(wallpaper.blur);

  if (wallpaper.kind === "custom" && wallpaper.customUri) {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: theme.colors.bg }]}>
        {Platform.OS === "web" ? (
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundImage: `url("${wallpaper.customUri}")`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                filter: webBlur > 0 ? `blur(${webBlur}px)` : undefined,
                transform: [{ scale: webBlur > 0 ? 1.08 : 1 }],
              } as any,
            ]}
          />
        ) : (
          <Image
            source={{ uri: wallpaper.customUri }}
            resizeMode="cover"
            blurRadius={blurRadiusNative(wallpaper.blur)}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: dimColor }]} />
      </View>
    );
  }

  if (preset) {
    const presetSource = isWide ? preset.desktopImage ?? preset.mobileImage : preset.mobileImage ?? preset.desktopImage;
    if (presetSource) {
      return (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: preset.base }]}>
          <Image
            source={presetSource}
            resizeMode="cover"
            blurRadius={Platform.OS === "web" ? 0 : blurRadiusNative(wallpaper.blur)}
            style={[
              StyleSheet.absoluteFill,
              styles.fullImg,
              Platform.OS === "web" && webBlur > 0
                ? ({ filter: `blur(${webBlur}px)`, transform: [{ scale: 1.08 }] } as any)
                : null,
            ]}
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: dimColor }]} />
        </View>
      );
    }

    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: preset.base }]}>
        <View
          style={[
            StyleSheet.absoluteFill,
            Platform.OS === "web" && webBlur > 0
              ? ({ filter: `blur(${webBlur}px)`, transform: [{ scale: 1.08 }] } as any)
              : null,
          ]}
        >
          {Platform.OS === "web" ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: preset.base,
                  backgroundImage: [
                    ...preset.orbs.map(
                      (o) => `radial-gradient(circle at ${o.cx}% ${o.cy}%, ${o.color}B8 0%, transparent ${o.r}%)`,
                    ),
                    preset.dots ? `radial-gradient(${preset.dots} 1px, transparent 1px)` : "",
                  ]
                    .filter(Boolean)
                    .join(", "),
                  backgroundSize: preset.dots
                    ? [...preset.orbs.map(() => "100% 100%"), "24px 24px"].join(", ")
                    : undefined,
                } as any,
              ]}
            />
          ) : (
            <Svg
              width="100%"
              height="100%"
              preserveAspectRatio="xMidYMid slice"
              viewBox="0 0 100 100"
              style={StyleSheet.absoluteFill}
            >
              <Defs>
                {preset.orbs.map((orb, i) => (
                  <RadialGradient key={i} id={`wp-orb-${i}`} cx={`${orb.cx}%`} cy={`${orb.cy}%`} r={`${orb.r}%`}>
                    <Stop offset="0%" stopColor={orb.color} stopOpacity={0.72} />
                    <Stop offset="100%" stopColor={orb.color} stopOpacity={0} />
                  </RadialGradient>
                ))}
                {preset.dots ? (
                  <Pattern id="wp-dots" width="6" height="6" patternUnits="userSpaceOnUse">
                    <Circle cx="1" cy="1" r="0.32" fill={preset.dots} />
                  </Pattern>
                ) : null}
              </Defs>
              <Rect x="0" y="0" width="100" height="100" fill={preset.base} />
              {preset.orbs.map((_, i) => (
                <Rect key={i} x="0" y="0" width="100" height="100" fill={`url(#wp-orb-${i})`} />
              ))}
              {preset.dots ? <Rect x="0" y="0" width="100" height="100" fill="url(#wp-dots)" /> : null}
            </Svg>
          )}
          {preset.artwork ? (
            <AnimeWallpaperArt artwork={preset.artwork} accent={preset.accent} accent2={preset.accent2} />
          ) : null}
        </View>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: dimColor }]} />
      </View>
    );
  }

  // No wallpaper selected: render the theme's subtle ambient glow so every theme feels alive.
  const [g1, g2] = theme.ambient;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: theme.colors.bg }]}>
      {Platform.OS === "web" ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundImage: `radial-gradient(62% 48% at 18% 8%, ${g1}, transparent 70%), radial-gradient(58% 46% at 86% 18%, ${g2}, transparent 72%)`,
            } as any,
          ]}
        />
      ) : (
        <Svg width="100%" height="100%" preserveAspectRatio="xMidYMid slice" viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="th-a" cx="18%" cy="8%" r="55%">
              <Stop offset="0%" stopColor={theme.colors.accent} stopOpacity={isDark ? 0.14 : 0.10} />
              <Stop offset="100%" stopColor={theme.colors.bg} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="th-b" cx="86%" cy="18%" r="50%">
              <Stop offset="0%" stopColor={theme.colors.infoBlue} stopOpacity={isDark ? 0.09 : 0.07} />
              <Stop offset="100%" stopColor={theme.colors.bg} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill={theme.colors.bg} />
          <Rect x="0" y="0" width="100" height="100" fill="url(#th-a)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#th-b)" />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden",
    zIndex: 0,
  },
  fullImg: {
    width: "100%",
    height: "100%",
  },
});
