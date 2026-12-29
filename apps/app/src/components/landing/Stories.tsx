import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { useTheme } from "../../lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "../../theme";
import { BrandIcon } from "../BrandIcon";
import content from "./content.json";
import { Appear, Reveal, useInView, useSteps } from "./motion";

type Styles = ReturnType<typeof createStyles>;
type DemoProps = { active: boolean; styles: Styles; colors: ThemeColors };

const Icon = ({ id, name }: { id: string; name: string }) => <BrandIcon iconKey={id} name={name} size={30} />;

function Row({ id, name, sub, right, styles }: { id: string; name: string; sub: string; right: React.ReactNode; styles: Styles }) {
  return (
    <View style={styles.row}>
      <Icon id={id} name={name} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{name}</Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      {right}
    </View>
  );
}

const PAYMENTS = [
  { id: "netflix", name: "Netflix", price: "₹649", when: "Monthly, next on the 4th" },
  { id: "spotify", name: "Spotify", price: "₹139", when: "Monthly, next on the 11th" },
  { id: "youtube", name: "YouTube Premium", price: "₹149", when: "Monthly, next on the 19th" },
];
const SCAN_HOLDS = [1400, 1100, 3600];

function ScanDemo({ active, styles }: DemoProps) {
  const step = useSteps(SCAN_HOLDS, active);
  return (
    <View style={styles.demo}>
      <Appear show={step < 2} y={0} style={styles.layer}>
        <Text style={styles.demoLabel}>Screenshot · UPI AutoPay</Text>
        <View style={styles.shot}>
          {PAYMENTS.map((p) => (
            <View key={p.id} style={styles.shotLine}>
              <Text style={styles.shotText}>{p.name}</Text>
              <Text style={[styles.shotText, TABULAR_NUMS]}>{p.price}</Text>
            </View>
          ))}
          <Appear show={step === 1} y={-90} style={styles.scanLine} />
        </View>
        <Appear show={step === 1} style={styles.chip}>
          <Text style={styles.chipText}>Shared to Flipdue, reading…</Text>
        </Appear>
      </Appear>
      <View style={[styles.layer, styles.layerTop]} pointerEvents="none">
        <Appear show={step === 2}>
          <Text style={styles.demoLabel}>Added 3 subscriptions</Text>
        </Appear>
        {PAYMENTS.map((p, i) => (
          <Appear key={p.id} show={step === 2} delay={150 + i * 180} x={24} y={0}>
            <Row styles={styles} id={p.id} name={p.name} sub={p.when} right={<Text style={[styles.price, TABULAR_NUMS]}>{p.price}</Text>} />
          </Appear>
        ))}
      </View>
    </View>
  );
}

const TRIAL_HOLDS = [900, 900, 900, 4000];

function TrialDemo({ active, styles }: DemoProps) {
  const step = useSteps(TRIAL_HOLDS, active);
  const days = [7, 4, 1, 1][step] ?? 1;
  return (
    <View style={styles.demo}>
      <Row
        styles={styles}
        id="adobe"
        name="Adobe Creative Cloud"
        sub="Free trial, then ₹4,230 a month"
        right={
          <View style={[styles.badge, days === 1 && styles.badgeWarn]}>
            <Text style={[styles.badgeText, days === 1 && styles.badgeWarnText, TABULAR_NUMS]}>
              {days === 1 ? "1 day left" : `${days} days left`}
            </Text>
          </View>
        }
      />
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: `${((7 - days) / 7) * 100}%` }]} />
      </View>
      <Appear show={step === 3} y={-18} style={styles.toast}>
        <Text style={styles.toastApp}>Flipdue · now</Text>
        <Text style={styles.rowTitle}>Your Adobe trial ends tomorrow</Text>
        <Text style={styles.rowSub}>Cancel today and you won't be charged ₹4,230.</Text>
      </Appear>
    </View>
  );
}

const IDLE_HOLDS = [1200, 1800, 3200];

function IdleDemo({ active, styles }: DemoProps) {
  const step = useSteps(IDLE_HOLDS, active);
  return (
    <View style={styles.demo}>
      <Text style={styles.demoLabel}>Still using these?</Text>
      <Row styles={styles} id="prime" name="Amazon Prime" sub="Not opened in 41 days" right={<Text style={styles.price}>₹299</Text>} />
      <Appear show={step >= 1} style={styles.actions}>
        <View style={[styles.action, step === 2 && styles.actionOn]}>
          <Text style={[styles.actionText, step === 2 && styles.actionOnText]}>Remind me to cancel</Text>
        </View>
        <View style={styles.action}>
          <Text style={styles.actionText}>Keep it</Text>
        </View>
      </Appear>
      <Appear show={step === 2} style={styles.chip}>
        <Text style={styles.chipText}>Done. You'll hear from us before it renews.</Text>
      </Appear>
    </View>
  );
}

const SPLIT_HOLDS = [900, 2000, 1800, 2600];
const FRIENDS = ["Aarav", "Meera", "Kabir"];

/** A decorative code, drawn from a fixed pattern. It is not scannable. */
function FakeQr({ color }: { color: string }) {
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < 17; y++) {
    for (let x = 0; x < 17; x++) {
      const corner = (x < 6 && y < 6) || (x > 10 && y < 6) || (x < 6 && y > 10);
      const cx = x > 10 ? x - 12 : x;
      const cy = y > 10 ? y - 12 : y;
      const ring = cx >= 0 && cx < 5 && cy >= 0 && cy < 5 && (cx === 0 || cy === 0 || cx === 4 || cy === 4 || (cx === 2 && cy === 2));
      if (corner ? ring : (x * 7 + y * 13 + x * y) % 3 === 0) {
        cells.push(<Rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} />);
      }
    }
  }
  return (
    <Svg width={76} height={76} viewBox="0 0 17 17">
      {cells}
    </Svg>
  );
}

function SplitDemo({ active, styles }: DemoProps) {
  const step = useSteps(SPLIT_HOLDS, active);
  return (
    <View style={styles.demo}>
      <Row styles={styles} id="youtube" name="YouTube Premium Family" sub="Split 4 ways" right={<Text style={styles.price}>₹299</Text>} />
      {/* The QR goes out first, then the same space shows who has paid. */}
      <View style={styles.splitBody}>
        <Appear show={step === 1} style={styles.qrWrap}>
          <View style={styles.qr}>
            <FakeQr color="#0E0E10" />
          </View>
          <Text style={styles.rowSub}>Emailed to each friend with their share</Text>
        </Appear>
        {FRIENDS.map((friend, i) => {
          const paid = step === 3 || (step === 2 && i === 0);
          return (
            <Appear key={friend} show={step >= 2} delay={i * 140} x={-20} y={0} style={styles.friend}>
              <Text style={styles.rowTitle}>{friend}</Text>
              <Text style={[styles.rowSub, TABULAR_NUMS]}>₹74.75</Text>
              <View style={[styles.badge, paid && styles.badgePaid]}>
                <Text style={[styles.badgeText, paid && styles.badgePaidText]}>{paid ? "Paid" : "Due"}</Text>
              </View>
            </Appear>
          );
        })}
      </View>
    </View>
  );
}

const STATS_HOLDS = [700, 4200];
const MONTHS = [52, 46, 58, 49, 92, 55, 61, 48, 57, 100, 54, 63];

function StatsDemo({ active, styles }: DemoProps) {
  const step = useSteps(STATS_HOLDS, active);
  return (
    <View style={styles.demo}>
      <Text style={styles.demoLabel}>Next 12 months</Text>
      <Appear show={step === 1}>
        <Text style={[styles.total, TABULAR_NUMS]}>₹38,412</Text>
      </Appear>
      <View style={styles.bars}>
        {MONTHS.map((h, i) => (
          <View key={i} style={styles.barSlot}>
            <Appear show={step === 1} delay={i * 60} y={h} style={[styles.bar, { height: h }, h > 80 && styles.barSpike]} />
          </View>
        ))}
      </View>
      <Appear show={step === 1} delay={900} style={styles.chip}>
        <Text style={styles.chipText}>May and October are your expensive months.</Text>
      </Appear>
    </View>
  );
}

const DEMOS = [ScanDemo, TrialDemo, IdleDemo, SplitDemo, StatsDemo];
const STORIES = content.stories.map((story, i) => ({ ...story, Demo: DEMOS[i]! }));
const EXTRAS = content.extras;

function Story({ story, flip, wide, styles, colors }: { story: (typeof STORIES)[number]; flip: boolean; wide: boolean; styles: Styles; colors: ThemeColors }) {
  const [ref, inView] = useInView(0.45);
  const { Demo } = story;
  return (
    <Reveal style={styles.storyWrap}>
      <View style={[styles.story, wide && styles.storyWide, wide && flip && { flexDirection: "row-reverse" }]}>
        <View style={[styles.storyText, wide && { flex: 1 }]}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{story.tag === "Android" ? "On Android" : story.tag}</Text>
          </View>
          <Text style={styles.storyTitle} role="heading" {...({ "aria-level": 2 } as object)}>{story.title}</Text>
          <Text style={styles.storyBody}>{story.body}</Text>
        </View>
        <View ref={ref} style={[styles.stage, wide && { flex: 1 }]}>
          <Demo active={inView} styles={styles} colors={colors} />
        </View>
      </View>
    </Reveal>
  );
}

export function Stories({ wide, android }: { wide: boolean; android: boolean }) {
  const { colors, shadows } = useTheme();
  const styles = useMemo(() => createStyles(colors, shadows), [colors, shadows]);
  // Android visitors see what their phone can do first; everyone else sees it last.
  const rank = (tag: string) => Number((tag === "Android") !== android);
  const ordered = [...STORIES].sort((a, b) => rank(a.tag) - rank(b.tag));
  return (
    <View style={styles.wrap}>
      {ordered.map((story, i) => (
        <Story key={story.title} story={story} flip={i % 2 === 1} wide={wide} styles={styles} colors={colors} />
      ))}
      <Reveal>
        <View style={styles.extras}>
          {EXTRAS.map((extra) => (
            <View key={extra} style={styles.extra}>
              <Text style={styles.extraText}>{extra}</Text>
            </View>
          ))}
        </View>
      </Reveal>
    </View>
  );
}

const createStyles = (C: ThemeColors, SHADOWS: ReturnType<typeof import("../../theme").getShadows>) =>
  StyleSheet.create({
    wrap: { width: "100%", maxWidth: 980, marginBottom: 64 },
    storyWrap: { marginBottom: 56 },
    story: { gap: 22 },
    storyWide: { flexDirection: "row", alignItems: "center", gap: 56 },
    storyText: { alignItems: "flex-start" },
    tag: { backgroundColor: C.pillBg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 12 },
    tagText: { fontSize: 11.5, fontWeight: "700", color: C.textSecondary },
    storyTitle: { fontSize: 28, lineHeight: 33, fontWeight: "700", color: C.text, letterSpacing: -0.9 },
    storyBody: { marginTop: 10, fontSize: 15.5, lineHeight: 23, color: C.textSecondary, maxWidth: 420 },
    stage: {
      backgroundColor: C.bgSubtle,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 28,
      padding: 18,
      alignItems: "center",
      overflow: "hidden",
    },
    demo: { width: "100%", maxWidth: 340, height: 250, justifyContent: "center", gap: 8 },
    layer: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "center", gap: 8 },
    layerTop: { zIndex: 2 },
    demoLabel: { fontSize: 12, fontWeight: "700", color: C.textMuted, marginBottom: 2 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      backgroundColor: C.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: C.border,
      padding: 11,
      ...(SHADOWS.badge as object),
    },
    rowText: { flex: 1 },
    rowTitle: { fontSize: 13.5, fontWeight: "600", color: C.text },
    rowSub: { fontSize: 12, color: C.textSecondary, marginTop: 1 },
    price: { fontSize: 13.5, fontWeight: "700", color: C.text },
    shot: {
      backgroundColor: C.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: C.borderStrong,
      padding: 14,
      gap: 14,
    },
    shotLine: { flexDirection: "row", justifyContent: "space-between" },
    shotText: { fontSize: 13, color: C.textSecondary },
    scanLine: { position: "absolute", left: 8, right: 8, bottom: 8, height: 2, borderRadius: 1, backgroundColor: C.checkGreen },
    chip: { alignSelf: "center", backgroundColor: C.paidGreenBg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, marginTop: 4 },
    chipText: { fontSize: 12, fontWeight: "600", color: C.savedGreen },
    badge: { backgroundColor: C.pillBg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
    badgeText: { fontSize: 11.5, fontWeight: "700", color: C.textSecondary },
    badgeWarn: { backgroundColor: C.warnAmberBg },
    badgeWarnText: { color: C.warnAmber },
    badgePaid: { backgroundColor: C.paidGreenBg },
    badgePaidText: { color: C.savedGreen },
    track: { height: 6, borderRadius: 3, backgroundColor: C.pillBg, overflow: "hidden", marginHorizontal: 4 },
    trackFill: { height: 6, borderRadius: 3, backgroundColor: C.warnAmber },
    toast: {
      marginTop: 8,
      backgroundColor: C.surfaceRaised,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: C.borderStrong,
      padding: 13,
      ...(SHADOWS.card as object),
    },
    toastApp: { fontSize: 11, color: C.textMuted, marginBottom: 3 },
    actions: { flexDirection: "row", gap: 8 },
    action: { flex: 1, alignItems: "center", borderRadius: 999, borderWidth: 1, borderColor: C.borderStrong, paddingVertical: 9, backgroundColor: C.surface },
    actionText: { fontSize: 12.5, fontWeight: "600", color: C.text },
    actionOn: { backgroundColor: C.todayBg, borderColor: C.todayBg },
    actionOnText: { color: C.todayText },
    friend: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 5 },
    splitBody: { height: 130, justifyContent: "center" },
    qrWrap: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: 8 },
    qr: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 9, borderWidth: 1, borderColor: C.borderStrong },
    total: { fontSize: 34, fontWeight: "800", color: C.text, letterSpacing: -1.2 },
    bars: { flexDirection: "row", alignItems: "flex-end", gap: 6, height: 108, overflow: "hidden" },
    barSlot: { flex: 1, justifyContent: "flex-end" },
    bar: { borderRadius: 5, backgroundColor: C.borderStrong },
    barSpike: { backgroundColor: C.warnAmber },
    extras: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
    extra: { borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
    extraText: { fontSize: 12.5, fontWeight: "600", color: C.textSecondary },
  });
