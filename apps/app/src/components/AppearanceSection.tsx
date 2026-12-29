import React, { useMemo, useState } from "react";
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { Check, ImagePlus, Trash2 } from "lucide-react-native";
import { useTheme } from "../lib/themeContext";
import {
  WALLPAPER_PRESETS,
  pickCustomWallpaper,
  type WallpaperBlur,
  type WallpaperPreset,
} from "../lib/wallpaper";
import { THEMES, type ThemeColors, type ThemeDefinition } from "../theme";
import { Choices, Row, SectionTitle, Toggle } from "./ui";

const DIM_STEPS = [
  { value: "15", label: "Light" },
  { value: "40", label: "Medium" },
  { value: "60", label: "Deep" },
  { value: "75", label: "Heavy" },
];

const BLUR_STEPS: Array<{ value: WallpaperBlur; label: string }> = [
  { value: "off", label: "Off" },
  { value: "soft", label: "Soft" },
  { value: "strong", label: "Strong" },
];

function ThemeCard({
  item,
  selected,
  onPress,
}: {
  item: ThemeDefinition;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={`${item.name} theme, ${item.tagline}`}
      style={({ pressed }) => [
        tcStyles.card,
        {
          backgroundColor: item.swatchBg,
          borderColor: selected ? colors.accent : item.colors.borderStrong,
          borderWidth: selected ? 2 : 1,
        },
        pressed && { opacity: 0.8 },
      ]}
    >
      {/* Mini tactile desk-calendar preview */}
      <View style={[tcStyles.miniCard, { backgroundColor: item.colors.surface, borderColor: item.colors.border }]}>
        <View style={tcStyles.miniSpirals}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[tcStyles.miniRing, { backgroundColor: item.colors.borderStrong }]} />
          ))}
        </View>
        <View style={tcStyles.miniRow}>
          <View style={[tcStyles.miniBar, { backgroundColor: item.colors.text }]} />
          <View style={[tcStyles.miniDot, { backgroundColor: item.colors.accent }]} />
        </View>
        <View style={[tcStyles.miniLine, { backgroundColor: item.colors.textFaint }]} />
      </View>

      <View style={tcStyles.meta}>
        <View style={{ flex: 1 }}>
          <Text style={[tcStyles.name, { color: item.colors.text }]} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={[tcStyles.tag, { color: item.colors.textSecondary }]} numberOfLines={1}>
            {item.tagline}
          </Text>
        </View>
        {selected ? (
          <View style={[tcStyles.check, { backgroundColor: item.colors.accent }]}>
            <Check size={11} color={item.mode === "dark" ? "#09090B" : "#FFFFFF"} strokeWidth={3} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function PresetTile({
  preset,
  selected,
  onPress,
}: {
  preset: WallpaperPreset;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${preset.name} wallpaper`}
      style={({ pressed }) => [
        wpStyles.tile,
        { borderColor: selected ? colors.accent : colors.border, borderWidth: selected ? 2 : 1 },
        pressed && { opacity: 0.8 },
      ]}
    >
      <View style={StyleSheet.absoluteFill}>
        {Platform.OS === "web" ? (
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: preset.base,
                backgroundImage: preset.orbs
                  .map((o) => `radial-gradient(circle at ${o.cx}% ${o.cy}%, ${o.color}CC 0%, transparent ${o.r}%)`)
                  .join(", "),
              } as any,
            ]}
          />
        ) : (
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
            <Defs>
              {preset.orbs.map((orb, i) => (
                <RadialGradient key={i} id={`pv-${preset.id}-${i}`} cx={`${orb.cx}%`} cy={`${orb.cy}%`} r={`${orb.r}%`}>
                  <Stop offset="0%" stopColor={orb.color} stopOpacity={0.85} />
                  <Stop offset="100%" stopColor={orb.color} stopOpacity={0} />
                </RadialGradient>
              ))}
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill={preset.base} />
            {preset.orbs.map((_, i) => (
              <Rect key={i} x="0" y="0" width="100" height="100" fill={`url(#pv-${preset.id}-${i})`} />
            ))}
          </Svg>
        )}
      </View>
      <View style={wpStyles.tileScrim}>
        <Text style={wpStyles.tileLabel} numberOfLines={1}>
          {preset.name}
        </Text>
      </View>
    </Pressable>
  );
}

export function AppearanceSection() {
  const { colors, themeId, setThemeId, wallpaper, hasWallpaper, updateWallpaper, clearWallpaper } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handlePickPhoto = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const uri = await pickCustomWallpaper(wallpaper.customUri);
      if (uri) {
        updateWallpaper({ kind: "custom", customUri: uri });
        setMsg("Wallpaper updated.");
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not load that image.");
    } finally {
      setBusy(false);
    }
  };

  const dimValue = DIM_STEPS.reduce((best, s) =>
    Math.abs(Number(s.value) - wallpaper.dim) < Math.abs(Number(best.value) - wallpaper.dim) ? s : best,
  ).value;

  return (
    <View style={styles.section}>
      <SectionTitle>Appearance</SectionTitle>
      <Text style={styles.hint}>Pick a mood for your desk calendar and optionally layer your own wallpaper.</Text>

      <View style={styles.themeGrid}>
        {THEMES.map((item) => (
          <ThemeCard
            key={item.id}
            item={item}
            selected={item.id === themeId}
            onPress={() => setThemeId(item.id)}
          />
        ))}
      </View>

      <View style={styles.wallpaperHeader}>
        <Text style={styles.subLabel}>Wallpaper</Text>
        <View style={styles.wpActions}>
          <Pressable
            onPress={() => void handlePickPhoto()}
            disabled={busy}
            accessibilityRole="button"
            style={({ pressed }) => [styles.uploadBtn, pressed && { opacity: 0.72 }]}
          >
            <ImagePlus size={14} color={colors.todayText} strokeWidth={2.2} />
            <Text style={styles.uploadBtnText}>{busy ? "Loading..." : wallpaper.customUri ? "Change photo" : "Upload photo"}</Text>
          </Pressable>
          {hasWallpaper ? (
            <Pressable
              onPress={clearWallpaper}
              accessibilityRole="button"
              accessibilityLabel="Remove wallpaper"
              style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.72 }]}
            >
              <Trash2 size={14} color={colors.dangerRed} strokeWidth={2.1} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={wpStyles.strip}>
        <Pressable
          onPress={() => updateWallpaper({ kind: "none" })}
          accessibilityRole="button"
          accessibilityLabel="No wallpaper"
          style={({ pressed }) => [
            wpStyles.tile,
            {
              backgroundColor: colors.pillBg,
              borderColor: wallpaper.kind === "none" ? colors.accent : colors.border,
              borderWidth: wallpaper.kind === "none" ? 2 : 1,
              alignItems: "center",
              justifyContent: "center",
            },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text style={[wpStyles.noneLabel, { color: colors.textSecondary }]}>None</Text>
        </Pressable>

        {wallpaper.customUri ? (
          <Pressable
            onPress={() => updateWallpaper({ kind: "custom" })}
            accessibilityRole="button"
            accessibilityLabel="Your custom wallpaper"
            style={({ pressed }) => [
              wpStyles.tile,
              {
                borderColor: wallpaper.kind === "custom" ? colors.accent : colors.border,
                borderWidth: wallpaper.kind === "custom" ? 2 : 1,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Image source={{ uri: wallpaper.customUri }} resizeMode="cover" style={StyleSheet.absoluteFill} />
            <View style={wpStyles.tileScrim}>
              <Text style={wpStyles.tileLabel} numberOfLines={1}>
                Custom
              </Text>
            </View>
          </Pressable>
        ) : null}

        {WALLPAPER_PRESETS.map((preset) => (
          <PresetTile
            key={preset.id}
            preset={preset}
            selected={wallpaper.kind === "preset" && wallpaper.presetId === preset.id}
            onPress={() => updateWallpaper({ kind: "preset", presetId: preset.id })}
          />
        ))}
      </ScrollView>

      {msg ? <Text style={styles.msg}>{msg}</Text> : null}

      {hasWallpaper ? (
        <View style={styles.tuning}>
          <Row label="Dim overlay" detail="Keeps numbers and titles crisp">
            <Choices
              options={DIM_STEPS}
              value={dimValue}
              onChange={(val) => updateWallpaper({ dim: Number(val) })}
            />
          </Row>
          <Row label="Blur">
            <Choices<WallpaperBlur>
              options={BLUR_STEPS}
              value={wallpaper.blur}
              onChange={(blur) => updateWallpaper({ blur })}
            />
          </Row>
          <Row
            label="Frosted surfaces"
            detail="Lets your wallpaper glow softly behind cards and the dock"
            right={
              <Toggle
                label="Frosted surfaces"
                value={wallpaper.glass}
                onChange={(glass) => updateWallpaper({ glass })}
              />
            }
            last
          />
        </View>
      ) : null}
    </View>
  );
}

const tcStyles = StyleSheet.create({
  card: {
    width: "48.2%",
    borderRadius: 18,
    padding: 10,
    gap: 10,
  },
  miniCard: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingTop: 6,
    gap: 6,
  },
  miniSpirals: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  miniRing: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  miniRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  miniBar: {
    width: "52%",
    height: 6,
    borderRadius: 3,
  },
  miniDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  miniLine: {
    width: "74%",
    height: 4,
    borderRadius: 2,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 2,
  },
  name: { fontSize: 13.5, fontWeight: "700", letterSpacing: -0.2 },
  tag: { fontSize: 11, marginTop: 1 },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});

const wpStyles = StyleSheet.create({
  strip: {
    gap: 10,
    paddingVertical: 4,
  },
  tile: {
    width: 78,
    height: 98,
    borderRadius: 14,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  tileScrim: {
    paddingHorizontal: 7,
    paddingVertical: 5,
    backgroundColor: "rgba(0,0,0,0.38)",
  },
  tileLabel: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "600",
  },
  noneLabel: {
    fontSize: 12.5,
    fontWeight: "600",
  },
});

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    section: { marginTop: 38, gap: 10 },
    hint: { fontSize: 13.5, lineHeight: 19, color: COLORS.textSecondary, marginTop: -4 },
    themeGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 10,
      marginTop: 4,
    },
    wallpaperHeader: {
      marginTop: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    subLabel: { fontSize: 15.5, fontWeight: "600", color: COLORS.text, letterSpacing: -0.2 },
    wpActions: { flexDirection: "row", alignItems: "center", gap: 8 },
    uploadBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 32,
      paddingHorizontal: 13,
      borderRadius: 999,
      backgroundColor: COLORS.todayBg,
    },
    uploadBtnText: { fontSize: 12.5, fontWeight: "600", color: COLORS.todayText },
    clearBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.dangerRedBg,
    },
    msg: { fontSize: 12.5, color: COLORS.textSecondary },
    tuning: { marginTop: 4 },
  });
