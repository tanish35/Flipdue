import React, { useMemo, useState } from "react";
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { Check, ImagePlus, Trash2 } from "lucide-react-native";
import { useTheme } from "../lib/themeContext";
import {
  WALLPAPER_PRESETS,
  pickCustomWallpaper,
  type WallpaperBlur,
  type WallpaperPreset,
  type WallpaperPresetId,
} from "../lib/wallpaper";
import { THEMES, type ThemeColors, type ThemeDefinition, type ThemeId } from "../theme";
import { AnimeWallpaperArt } from "./AnimeWallpaperArt";
import { Choices, Row, SectionTitle, Toggle } from "./ui";

const DIM_STEPS = [
  { value: "0", label: "Off" },
  { value: "20", label: "Light" },
  { value: "38", label: "Medium" },
  { value: "58", label: "Deep" },
  { value: "75", label: "Heavy" },
];

const BLUR_STEPS: Array<{ value: WallpaperBlur; label: string }> = [
  { value: "off", label: "Off" },
  { value: "soft", label: "Soft" },
  { value: "strong", label: "Strong" },
];

// Selecting an anime theme pairs smoothly with its matching bespoke wallpaper.
const ANIME_THEME_WALLPAPER: Partial<Record<ThemeId, WallpaperPresetId>> = {
  bleach: "bleach-slash",
  jjk: "jjk-domain",
  "black-clover": "clover-grimoire",
  tbhx: "tbhx-spotlight",
  chainsaw: "chainsaw-hazard",
};

type PanelTab = "themes" | "wallpapers";
type ThemeFilter = "all" | "anime" | "classic";
type WallpaperFilter = "all" | "anime" | "gradient";

function ThemeChip({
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
      <View style={tcStyles.top}>
        <View style={[tcStyles.miniCard, { backgroundColor: item.colors.surface, borderColor: item.colors.border }]}>
          <View style={[tcStyles.miniBar, { backgroundColor: item.colors.text }]} />
          <View style={[tcStyles.miniDot, { backgroundColor: item.colors.accent }]} />
        </View>
        {selected ? (
          <View style={[tcStyles.check, { backgroundColor: item.colors.accent }]}>
            <Check size={10} color={item.mode === "dark" ? "#09090B" : "#FFFFFF"} strokeWidth={3} />
          </View>
        ) : item.group === "anime" ? (
          <View style={[tcStyles.badge, { backgroundColor: item.colors.accentSoft }]}>
            <Text style={[tcStyles.badgeText, { color: item.colors.accent }]}>ANIME</Text>
          </View>
        ) : null}
      </View>
      <Text style={[tcStyles.name, { color: item.colors.text }]} numberOfLines={1}>
        {item.name}
      </Text>
      <Text style={[tcStyles.tag, { color: item.colors.textSecondary }]} numberOfLines={1}>
        {item.tagline}
      </Text>
    </Pressable>
  );
}

function PresetTile({
  preset,
  selected,
  isWide,
  onPress,
}: {
  preset: WallpaperPreset;
  selected: boolean;
  isWide: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const imgSource = isWide ? preset.desktopImage ?? preset.mobileImage : preset.mobileImage ?? preset.desktopImage;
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
        {imgSource ? (
          <Image source={imgSource} resizeMode="cover" style={StyleSheet.absoluteFill} />
        ) : Platform.OS === "web" ? (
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
        {!imgSource && preset.artwork ? (
          <AnimeWallpaperArt artwork={preset.artwork} accent={preset.accent} accent2={preset.accent2} compact />
        ) : null}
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
  const { colors, theme, themeId, setThemeId, wallpaper, hasWallpaper, updateWallpaper, clearWallpaper } = useTheme();
  const { width, height } = useWindowDimensions();
  const isWide = width >= height || width >= 760;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PanelTab>("themes");
  const [themeFilter, setThemeFilter] = useState<ThemeFilter>("all");
  const [wpFilter, setWpFilter] = useState<WallpaperFilter>("all");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const activePreset =
    wallpaper.kind === "preset"
      ? WALLPAPER_PRESETS.find((p) => p.id === wallpaper.presetId) ?? null
      : null;

  const summaryLabel =
    wallpaper.kind === "custom" && wallpaper.customUri
      ? `${theme.name} · Photo`
      : activePreset
        ? theme.name.toLowerCase().includes(activePreset.name.toLowerCase())
          ? theme.name
          : `${theme.name} · ${activePreset.name}`
        : theme.name;

  const shownThemes = useMemo(
    () => (themeFilter === "all" ? THEMES : THEMES.filter((t) => t.group === themeFilter)),
    [themeFilter],
  );

  const shownWallpapers = useMemo(
    () => (wpFilter === "all" ? WALLPAPER_PRESETS : WALLPAPER_PRESETS.filter((w) => w.group === wpFilter)),
    [wpFilter],
  );

  const handleSelectTheme = (item: ThemeDefinition) => {
    setThemeId(item.id);
    const paired = ANIME_THEME_WALLPAPER[item.id];
    if (paired && wallpaper.kind !== "custom") {
      updateWallpaper({ kind: "preset", presetId: paired });
    }
  };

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
      <Row
        label="Theme & wallpaper"
        detail={open ? "Tap to collapse" : theme.tagline}
        open={open}
        onPress={() => setOpen((prev) => !prev)}
        right={
          <View style={styles.previewPill}>
            <View style={[styles.swatchCircle, { backgroundColor: theme.swatchBg, borderColor: theme.colors.borderStrong }]}>
              <View style={[styles.swatchDot, { backgroundColor: theme.colors.accent }]} />
            </View>
            {wallpaper.kind === "custom" && wallpaper.customUri ? (
              <Image source={{ uri: wallpaper.customUri }} style={styles.miniWp} />
            ) : activePreset ? (
              (isWide ? activePreset.desktopImage ?? activePreset.mobileImage : activePreset.mobileImage ?? activePreset.desktopImage) ? (
                <Image
                  source={(isWide ? activePreset.desktopImage ?? activePreset.mobileImage : activePreset.mobileImage ?? activePreset.desktopImage)!}
                  resizeMode="cover"
                  style={styles.miniWp}
                />
              ) : (
                <View style={[styles.miniWp, { backgroundColor: activePreset.base, overflow: "hidden" }]}>
                  <View style={[styles.miniWpOrb, { backgroundColor: activePreset.orbs[0]?.color ?? activePreset.base }]} />
                </View>
              )
            ) : null}
            <Text style={styles.previewText} numberOfLines={1}>
              {summaryLabel}
            </Text>
          </View>
        }
        last
      >
        <View style={styles.panel}>
          <Choices<PanelTab>
            options={[
              { value: "themes", label: `Themes (${THEMES.length})` },
              { value: "wallpapers", label: `Wallpapers (${WALLPAPER_PRESETS.length})` },
            ]}
            value={tab}
            onChange={setTab}
          />

          {tab === "themes" ? (
            <>
              <View style={styles.filterRow}>
                <Choices<ThemeFilter>
                  options={[
                    { value: "all", label: "All" },
                    { value: "anime", label: "Anime" },
                    { value: "classic", label: "Classic" },
                  ]}
                  value={themeFilter}
                  onChange={setThemeFilter}
                />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hStrip}>
                {shownThemes.map((item) => (
                  <ThemeChip
                    key={item.id}
                    item={item}
                    selected={item.id === themeId}
                    onPress={() => handleSelectTheme(item)}
                  />
                ))}
              </ScrollView>
            </>
          ) : (
            <>
              <View style={styles.wpToolbar}>
                <View style={{ flex: 1 }}>
                  <Choices<WallpaperFilter>
                    options={[
                      { value: "all", label: "All" },
                      { value: "anime", label: "Anime" },
                      { value: "gradient", label: "Gradients" },
                    ]}
                    value={wpFilter}
                    onChange={setWpFilter}
                  />
                </View>
                <Pressable
                  onPress={() => void handlePickPhoto()}
                  disabled={busy}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.uploadBtn, pressed && { opacity: 0.72 }]}
                >
                  <ImagePlus size={13} color={colors.todayText} strokeWidth={2.2} />
                  <Text style={styles.uploadBtnText}>
                    {busy ? "..." : wallpaper.customUri ? "Change" : "Upload"}
                  </Text>
                </Pressable>
                {hasWallpaper ? (
                  <Pressable
                    onPress={clearWallpaper}
                    accessibilityRole="button"
                    accessibilityLabel="Remove wallpaper"
                    style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.72 }]}
                  >
                    <Trash2 size={13} color={colors.dangerRed} strokeWidth={2.1} />
                  </Pressable>
                ) : null}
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
                        Photo
                      </Text>
                    </View>
                  </Pressable>
                ) : null}

                {shownWallpapers.map((preset) => (
                  <PresetTile
                    key={preset.id}
                    preset={preset}
                    isWide={isWide}
                    selected={wallpaper.kind === "preset" && wallpaper.presetId === preset.id}
                    onPress={() => updateWallpaper({ kind: "preset", presetId: preset.id })}
                  />
                ))}
              </ScrollView>

              {msg ? <Text style={styles.msg}>{msg}</Text> : null}

              {hasWallpaper ? (
                <View style={styles.tuning}>
                  <Row label="Dim">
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
                    detail="Shows your wallpaper softly behind cards"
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
            </>
          )}
        </View>
      </Row>
    </View>
  );
}

const tcStyles = StyleSheet.create({
  card: {
    width: 128,
    borderRadius: 16,
    padding: 9,
    gap: 5,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  miniCard: {
    width: 44,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  miniBar: {
    width: 18,
    height: 4,
    borderRadius: 2,
  },
  miniDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  check: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  badgeText: {
    fontSize: 8.5,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  name: { fontSize: 13, fontWeight: "700", letterSpacing: -0.2 },
  tag: { fontSize: 10.5 },
});

const wpStyles = StyleSheet.create({
  strip: {
    gap: 9,
    paddingVertical: 2,
  },
  tile: {
    width: 76,
    height: 98,
    borderRadius: 14,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  tileScrim: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: "rgba(0,0,0,0.44)",
  },
  tileLabel: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "600",
  },
  noneLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
});

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    section: { marginTop: 40, gap: 4 },
    previewPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      maxWidth: 180,
      height: 30,
      paddingLeft: 5,
      paddingRight: 10,
      borderRadius: 999,
      backgroundColor: COLORS.pillBg,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    swatchCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    swatchDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    miniWp: {
      width: 16,
      height: 16,
      borderRadius: 4,
    },
    miniWpOrb: {
      width: 10,
      height: 10,
      borderRadius: 5,
      position: "absolute",
      top: 1,
      left: 1,
      opacity: 0.85,
    },
    previewText: {
      fontSize: 12.5,
      fontWeight: "600",
      color: COLORS.text,
      flexShrink: 1,
    },
    panel: {
      gap: 12,
      paddingTop: 2,
    },
    filterRow: {
      marginTop: -2,
    },
    hStrip: {
      gap: 9,
      paddingVertical: 2,
    },
    wpToolbar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    uploadBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      height: 32,
      paddingHorizontal: 11,
      borderRadius: 999,
      backgroundColor: COLORS.todayBg,
    },
    uploadBtnText: { fontSize: 12, fontWeight: "600", color: COLORS.todayText },
    clearBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.dangerRedBg,
    },
    msg: { fontSize: 12, color: COLORS.textSecondary },
    tuning: { marginTop: 2 },
  });
