import React from "react";
import { StyleSheet } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import type { AnimeArtworkId } from "../lib/wallpaper";

/**
 * Bespoke, stylized vector artwork for the anime wallpaper collection.
 * Renders crisply at any aspect ratio on Web, macOS, Windows, Android, and iOS — 100% offline.
 */
export function AnimeWallpaperArt({
  artwork,
  accent = "#F43F5E",
  accent2 = "#38BDF8",
  compact = false,
}: {
  artwork: AnimeArtworkId;
  accent?: string;
  accent2?: string;
  compact?: boolean;
}) {
  const sw = compact ? 1.4 : 0.7;

  if (artwork === "slash") {
    // Bleach: moon halo, razor diagonal crimson Getsuga slash, floating reishi embers
    return (
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="bl-slash" x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={accent} stopOpacity="0" />
            <Stop offset="35%" stopColor={accent} stopOpacity="0.92" />
            <Stop offset="70%" stopColor="#FFE4E6" stopOpacity="0.9" />
            <Stop offset="100%" stopColor={accent} stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="bl-echo" x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={accent2} stopOpacity="0" />
            <Stop offset="50%" stopColor={accent2} stopOpacity="0.55" />
            <Stop offset="100%" stopColor={accent2} stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="bl-moon" cx="72%" cy="26%" r="22%">
            <Stop offset="0%" stopColor="#FFF1F2" stopOpacity="0.22" />
            <Stop offset="60%" stopColor={accent} stopOpacity="0.16" />
            <Stop offset="100%" stopColor={accent} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="72" cy="26" r="22" fill="url(#bl-moon)" />
        <Circle cx="72" cy="26" r="11" stroke="rgba(255,228,230,0.22)" strokeWidth={sw * 0.8} fill="none" />
        {/* Crescent slash arc */}
        <Path d="M -8 96 Q 42 52 108 10 Q 52 62 -2 106 Z" fill="url(#bl-slash)" opacity={0.82} />
        <Path d="M -4 82 Q 46 46 106 24" stroke="url(#bl-echo)" strokeWidth={compact ? 1.8 : 0.9} fill="none" />
        <Path d="M 10 102 Q 56 64 110 26" stroke="rgba(244,63,94,0.45)" strokeWidth={sw} fill="none" />
        {/* Floating reishi & ember sparks */}
        <Circle cx="24" cy="34" r="1" fill="#FFE4E6" opacity="0.65" />
        <Circle cx="40" cy="18" r="0.8" fill={accent} opacity="0.8" />
        <Circle cx="62" cy="68" r="1.2" fill={accent2} opacity="0.6" />
        <Circle cx="82" cy="54" r="0.9" fill={accent} opacity="0.7" />
        <Circle cx="30" cy="78" r="1.1" fill={accent} opacity="0.55" />
        <Circle cx="88" cy="30" r="0.7" fill="#FFF1F2" opacity="0.5" />
      </Svg>
    );
  }

  if (artwork === "domain") {
    // JJK: Infinite Void concentric domain rings + glowing cyan/violet rift horizon
    return (
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="jjk-core" cx="50%" cy="46%" r="36%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
            <Stop offset="22%" stopColor={accent} stopOpacity="0.45" />
            <Stop offset="62%" stopColor={accent2} stopOpacity="0.22" />
            <Stop offset="100%" stopColor="#040612" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="jjk-beam" x1="0%" y1="50%" x2="100%" y2="50%">
            <Stop offset="0%" stopColor={accent2} stopOpacity="0" />
            <Stop offset="50%" stopColor={accent} stopOpacity="0.85" />
            <Stop offset="100%" stopColor={accent2} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Circle cx="50" cy="46" r="38" fill="url(#jjk-core)" />
        {/* Concentric domain horizon rings */}
        <Circle cx="50" cy="46" r="14" stroke={accent} strokeOpacity="0.55" strokeWidth={sw} fill="none" />
        <Circle cx="50" cy="46" r="24" stroke={accent2} strokeOpacity="0.38" strokeWidth={sw * 0.9} strokeDasharray="3 2" fill="none" />
        <Circle cx="50" cy="46" r="35" stroke={accent} strokeOpacity="0.22" strokeWidth={sw * 0.8} fill="none" />
        <Circle cx="50" cy="46" r="46" stroke="rgba(224,242,254,0.12)" strokeWidth={sw * 0.7} fill="none" />
        {/* Cursed energy horizon streak */}
        <Rect x="0" y="45.6" width="100" height={compact ? 1.5 : 0.7} fill="url(#jjk-beam)" />
        {/* Starlight particles */}
        <Line x1="12" y1="20" x2="26" y2="30" stroke={accent} strokeOpacity="0.35" strokeWidth={sw * 0.8} />
        <Line x1="88" y1="22" x2="74" y2="32" stroke={accent2} strokeOpacity="0.35" strokeWidth={sw * 0.8} />
        <Line x1="16" y1="80" x2="32" y2="66" stroke={accent2} strokeOpacity="0.3" strokeWidth={sw * 0.7} />
        <Line x1="84" y1="78" x2="68" y2="64" stroke={accent} strokeOpacity="0.3" strokeWidth={sw * 0.7} />
        <Circle cx="28" cy="24" r="0.9" fill="#E0F2FE" opacity="0.7" />
        <Circle cx="76" cy="28" r="1.1" fill={accent2} opacity="0.75" />
        <Circle cx="66" cy="72" r="0.9" fill={accent} opacity="0.65" />
        <Circle cx="22" cy="68" r="0.8" fill="#E0F2FE" opacity="0.55" />
      </Svg>
    );
  }

  if (artwork === "grimoire") {
    // Black Clover: geometric 5-leaf sigil silhouette + anti-magic crimson streaks + gold dust
    return (
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="bc-streak" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={accent} stopOpacity="0" />
            <Stop offset="50%" stopColor={accent} stopOpacity="0.6" />
            <Stop offset="100%" stopColor={accent2} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        {/* Subtle grimoire magic circle */}
        <G opacity="0.28">
          <Circle cx="50" cy="48" r="29" stroke={accent2} strokeWidth={sw * 0.8} fill="none" />
          <Circle cx="50" cy="48" r="24" stroke={accent} strokeWidth={sw * 0.8} strokeDasharray="2 2.5" fill="none" />
          {/* 5-leaf clover stylized petals */}
          <G transform="translate(50 48)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <Path
                key={deg}
                d="M 0 -2 Q 7 -13 0 -19 Q -7 -13 0 -2 Z"
                transform={`rotate(${deg})`}
                fill={accent}
                fillOpacity="0.45"
                stroke={accent2}
                strokeWidth={sw * 0.5}
              />
            ))}
          </G>
        </G>
        {/* Anti-magic slash ribbons */}
        <Path d="M -6 22 L 106 76" stroke="url(#bc-streak)" strokeWidth={compact ? 2.4 : 1.1} />
        <Path d="M 10 -4 L 92 104" stroke={accent} strokeOpacity="0.24" strokeWidth={sw * 0.9} />
        <Path d="M -4 88 L 94 14" stroke={accent2} strokeOpacity="0.22" strokeWidth={sw * 0.7} />
        {/* Arcane gold dust */}
        <Circle cx="20" cy="28" r="1" fill={accent2} opacity="0.7" />
        <Circle cx="78" cy="24" r="1.2" fill={accent2} opacity="0.6" />
        <Circle cx="84" cy="70" r="1" fill={accent} opacity="0.75" />
        <Circle cx="18" cy="76" r="0.9" fill={accent} opacity="0.6" />
        <Circle cx="52" cy="14" r="0.8" fill="#FEF08A" opacity="0.75" />
      </Svg>
    );
  }

  if (artwork === "spotlight") {
    // To Be Hero X: bold stage spotlights, crisp X-axis prism beams, electric cyan + hero gold
    return (
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="tx-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={accent} stopOpacity="0.42" />
            <Stop offset="100%" stopColor={accent} stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="tx-gold" x1="100%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={accent2} stopOpacity="0.38" />
            <Stop offset="100%" stopColor={accent2} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        {/* Crossed hero stage spotlight cones */}
        <Polygon points="0,0 38,0 100,100 54,100" fill="url(#tx-cyan)" />
        <Polygon points="62,0 100,0 46,100 0,100" fill="url(#tx-gold)" />
        {/* Sharp geometric X signature */}
        <Line x1="6" y1="8" x2="94" y2="92" stroke={accent} strokeOpacity="0.52" strokeWidth={sw * 1.1} />
        <Line x1="94" y1="8" x2="6" y2="92" stroke={accent2} strokeOpacity="0.48" strokeWidth={sw * 1.1} />
        {/* Center stage burst */}
        <Circle cx="50" cy="50" r="12" stroke="rgba(255,255,255,0.22)" strokeWidth={sw * 0.8} fill="none" />
        <Polygon points="50,38 53,47 62,50 53,53 50,62 47,53 38,50 47,47" fill="#FFFFFF" fillOpacity="0.22" />
        {/* Corner prism accents */}
        <Polygon points="14,68 20,62 22,74" fill={accent} fillOpacity="0.4" />
        <Polygon points="82,30 88,24 86,36" fill={accent2} fillOpacity="0.45" />
      </Svg>
    );
  }

  // Chainsaw Man: diagonal hazard-orange bars, gritty ink contrast, sharp spark bursts
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="csm-bar" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor={accent} stopOpacity="0.72" />
          <Stop offset="65%" stopColor={accent2} stopOpacity="0.48" />
          <Stop offset="100%" stopColor={accent2} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      {/* Dynamic manga-panel hazard diagonal stripes */}
      <Polygon points="-10,18 110,-6 110,6 -10,30" fill="url(#csm-bar)" opacity="0.55" />
      <Polygon points="-10,82 110,56 110,62 -10,88" fill={accent} opacity="0.32" />
      <Polygon points="-10,92 110,68 110,72 -10,96" fill={accent2} opacity="0.38" />
      {/* Ripcord / blade tooth silhouettes along diagonal edge */}
      <G opacity="0.28">
        {[12, 26, 40, 54, 68, 82].map((x) => (
          <Polygon key={x} points={`${x},${26 - x * 0.16} ${x + 5},${21 - x * 0.16} ${x + 8},${28 - x * 0.16}`} fill="#FFF5EC" />
        ))}
      </G>
      {/* Crossed spark lines */}
      <Line x1="22" y1="42" x2="40" y2="56" stroke="#FFE4D6" strokeOpacity="0.42" strokeWidth={sw} />
      <Line x1="68" y1="28" x2="86" y2="44" stroke={accent} strokeOpacity="0.65" strokeWidth={sw * 1.1} />
      <Circle cx="30" cy="48" r="1.2" fill="#FFF5EC" opacity="0.75" />
      <Circle cx="74" cy="36" r="1.3" fill={accent} opacity="0.85" />
      <Circle cx="60" cy="74" r="1" fill={accent2} opacity="0.7" />
      <Circle cx="18" cy="70" r="1.1" fill={accent} opacity="0.65" />
    </Svg>
  );
}
