import React, { useMemo, useRef, useState } from "react";
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as ExpoLinking from "expo-linking";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Check, ChevronDown, Copy, Download, Moon, Sun } from "lucide-react-native";
import {
  PRESET_BY_KEY,
  daysInMonth,
  formatDateParts,
  groupOccurrencesByDate,
  occurrencesInRange,
  parseDate,
  type Subscription,
} from "@cadence/shared";
import { api, getApiBaseUrl } from "../lib/api";
import { signInWithAccountSheet } from "../lib/googleSignIn";
import { isTauriEnvironment, usesBearerAuth } from "../lib/storage";
import { useTheme } from "../lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "../theme";
import { FlipdueLogo } from "./FlipdueLogo";
import content from "./landing/content.json";
import { DOWNLOADS, visitorPlatform, type VisitorPlatform } from "./landing/downloads";
import { Platforms } from "./landing/Platforms";
import { Stories } from "./landing/Stories";
import { SpiralCalendar } from "./SpiralCalendar";

interface LoginScreenProps {
  authError: string | null;
  oauthConfigured: boolean | null;
  callbackUrl: string | null;
  today: string;
  onNativeLoginSuccess: () => void;
  /** Set when someone who is already signed in is viewing the homepage. */
  onOpenApp?: () => void;
}

const REPO_URL = "https://github.com/tanish35/Flipdue";
const BREW_CMD = "brew install --cask tanish35/tap/flipdue";

const ERROR_TEXT: Record<string, string> = {
  setup: "Google OAuth secrets aren't set on the Worker yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET via wrangler secret put.",
  cancelled: "Google sign-in was cancelled. Try again when you're ready.",
  state: "Sign-in session expired. Please try again.",
  exchange: "Could not complete sign-in with Google. Check the authorized redirect URI.",
  verify: "Google ID token verification failed.",
  user: "Could not load your account profile.",
};

const FAQS = content.faqs;

const FREE = "Free forever · Hosted on Cloudflare";
const INTRO = "A desk calendar for your subscriptions. See what's due, get warned before you're charged, and split the bill with friends.";

/** The top of the page speaks to the device it is being read on. */
const HERO: Record<VisitorPlatform, { eyebrow: string; copy: string }> = {
  android: {
    eyebrow: "Free on Android · No Play Store needed",
    copy: "Share a screenshot and your subscriptions add themselves. Flipdue warns you before you're charged and flags the apps you never open.",
  },
  ios: {
    eyebrow: "iPhone app coming soon",
    copy: `${INTRO} Use it in Safari today.`,
  },
  mac: { eyebrow: FREE, copy: `${INTRO} On your Mac it gets its own window, menu bar shortcuts and notifications.` },
  windows: { eyebrow: FREE, copy: `${INTRO} On Windows it gets its own window, keyboard shortcuts and notifications.` },
  other: { eyebrow: FREE, copy: `${INTRO} Free on Web, Android, Mac and Windows.` },
};

const SITE_PAGES = [
  ["/features", "Features"],
  ["/download", "Download"],
  ["/faq", "FAQ"],
  ["/compare", "Compare"],
  ["/privacy", "Privacy"],
] as const;

/** Sample subscriptions so the hero calendar turns with real tactile data. */
function sampleSubscriptions(today: string): Subscription[] {
  const { year, month } = parseDate(today);
  const on = (key: string, day: number): Subscription => {
    const preset = PRESET_BY_KEY.get(key)!;
    return {
      id: key,
      userId: "sample",
      name: preset.name,
      iconKey: key,
      iconBg: preset.bg,
      iconUrl: null,
      price: preset.defaultPrice,
      currency: "USD",
      billingCycle: "monthly",
      intervalDays: null,
      nextRenewalDate: formatDateParts(year, month, day),
      anchorDay: day,
      status: "active",
      category: preset.category,
      paymentMethod: "",
      reminderDaysBefore: 0,
      cancellationDate: null,
      cancellationDaysBefore: 0,
      autoRenew: true,
      notes: "",
      tags: [],
      url: null,
      lastPaidDate: null,
      pausedAt: null,
      resumeDate: null,
      canceledAt: null,
      shares: [],
      createdAt: "",
      updatedAt: "",
    };
  };
  return [
    on("notion", 2),
    on("google-one", 6),
    on("spotify", 17),
    on("figma", 17),
    on("netflix", 17),
    on("dropbox", 26),
  ];
}

export function LoginScreen({
  authError,
  oauthConfigured,
  callbackUrl,
  today,
  onNativeLoginSuccess,
  onOpenApp,
}: LoginScreenProps) {
  const { width } = useWindowDimensions();
  const isDesktop = isTauriEnvironment();
  const isNativeMobile = Platform.OS === "ios" || Platform.OS === "android";
  const isWide = width >= 880;
  const isMid = width >= 640;
  const { colors, shadows, isDark, toggleMode } = useTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);

  const [view, setView] = useState(() => parseDate(today));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [copiedBrew, setCopiedBrew] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [desktopSigningIn, setDesktopSigningIn] = useState(false);
  const [desktopAuthErr, setDesktopAuthErr] = useState<string | null>(null);

  const samples = useMemo(() => sampleSubscriptions(today), [today]);
  const groups = useMemo(() => {
    const from = formatDateParts(view.year, view.month, 1);
    const to = formatDateParts(view.year, view.month, daysInMonth(view.year, view.month));
    return new Map(
      groupOccurrencesByDate(occurrencesInRange(samples, from, to, today, "USD", null)).map((g) => [g.date, g]),
    );
  }, [samples, view, today]);

  const step = (delta: number) =>
    setView((v) => {
      const months = v.year * 12 + v.month - 1 + delta;
      return { year: Math.floor(months / 12), month: (months % 12) + 1, day: 1 };
    });

  const handleGoogleSignIn = async () => {
    const base = getApiBaseUrl();

    if (!usesBearerAuth()) {
      const target = `${base}/api/auth/google`;
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.location.href = target;
      }
      return;
    }

    if (isTauriEnvironment()) {
      setDesktopAuthErr(null);
      setDesktopSigningIn(true);
      try {
        const invoke = (window as any).__TAURI__?.core?.invoke ?? (window as any).__TAURI_INTERNALS__?.invoke;
        if (typeof invoke !== "function") {
          throw new Error("Desktop sign-in bridge is unavailable. Please reinstall Flipdue.");
        }
        const code = await invoke("start_desktop_oauth", { baseUrl: base });
        if (typeof code === "string" && code) {
          await api.exchangeNativeCode(code);
          onNativeLoginSuccess();
        }
      } catch (err) {
        setDesktopAuthErr(err instanceof Error ? err.message : String(err));
      } finally {
        setDesktopSigningIn(false);
      }
      return;
    }

    if (Platform.OS === "android") {
      setDesktopAuthErr(null);
      setDesktopSigningIn(true);
      try {
        if (await signInWithAccountSheet()) onNativeLoginSuccess();
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        // Google's code 10 means this build's signing key is not registered.
        setDesktopAuthErr(
          message.includes("DEVELOPER_ERROR")
            ? "Google sign-in isn't set up for this build of the app yet."
            : message,
        );
      } finally {
        setDesktopSigningIn(false);
      }
      return;
    }

    const redirectUri = ExpoLinking.createURL("auth");
    const authUrl = `${base}/api/auth/google?mode=native&redirect_uri=${encodeURIComponent(redirectUri)}`;
    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);
    if (result.type === "success" && result.url) {
      const parsed = ExpoLinking.parse(result.url);
      const code = parsed.queryParams?.code;
      if (typeof code === "string") {
        await api.exchangeNativeCode(code);
        onNativeLoginSuccess();
      }
    }
  };

  const scrollRef = useRef<ScrollView>(null);
  const downloadsY = useRef(0);
  const scrollToDownloads = () => scrollRef.current?.scrollTo({ y: downloadsY.current - 16, animated: true });

  const visitor = visitorPlatform();
  const myDownload =
    visitor === "android" || visitor === "mac" || visitor === "windows"
      ? { url: DOWNLOADS[visitor], label: `Download for ${visitor === "mac" ? "Mac" : visitor === "windows" ? "Windows" : "Android"}` }
      : null;

  const enterApp = onOpenApp ?? handleGoogleSignIn;

  const appFirst = visitor === "android" && !onOpenApp;

  const copyBrew = async () => {
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(BREW_CMD);
        setCopiedBrew(true);
        setTimeout(() => setCopiedBrew(false), 2000);
      }
    } catch {
      // ignore
    }
  };

  // Native macOS / Windows desktop sign-in window (no web marketing scroll)
  if (isDesktop) {
    return (
      <View style={styles.desktopAuthRoot}>
        {/* Draggable macOS overlay titlebar strip clearing traffic lights */}
        <View
          style={styles.desktopDragBar}
          // @ts-ignore tauri drag region attribute on webview
          dataSet={{ tauriDragRegion: "true" }}
        >
          <View style={styles.desktopDragRight}>
            <Pressable
              onPress={toggleMode}
              hitSlop={8}
              style={({ pressed }) => [styles.themeBtn, pressed && { opacity: 0.78 }]}
              accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? (
                <Sun size={15} color={colors.text} strokeWidth={2} />
              ) : (
                <Moon size={15} color={colors.text} strokeWidth={2} />
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.desktopAuthBody}>
          <View style={styles.desktopAuthLeft}>
            <View style={styles.desktopBrandRow}>
              <FlipdueLogo size={42} />
              <Text style={styles.desktopBrandTitle}>Flipdue</Text>
            </View>
            <Text style={styles.desktopHeadline}>Every renewal,{"\n"}before it hits.</Text>
            <Text style={styles.desktopSub}>
              Sign in with Google to sync your desk calendar, alerts, and 12-month insights across devices.
            </Text>

            {desktopAuthErr || authError ? (
              <View style={styles.noticeBox}>
                <Text style={styles.noticeText}>
                  {desktopAuthErr ?? ERROR_TEXT[authError ?? ""] ?? "Sign-in failed. Please try again."}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={handleGoogleSignIn}
              disabled={desktopSigningIn}
              style={({ pressed }) => [
                styles.googleBtn,
                { alignSelf: "flex-start" },
                (pressed || desktopSigningIn) && { opacity: 0.78 },
              ]}
              accessibilityLabel="Continue with Google"
            >
              <Svg width={17} height={17} viewBox="0 0 24 24">
                <Path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z" />
                <Path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.9-2.1-6.8-5H1.2v3.1A12 12 0 0 0 12 24z" />
                <Path fill="#FBBC05" d="M5.2 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4-3.1z" />
                <Path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.2 6.6l4 3.1c.9-2.9 3.6-4.9 6.8-4.9z" />
              </Svg>
              <Text style={styles.googleBtnText}>
                {desktopSigningIn ? "Finish sign-in in browser..." : "Continue with Google"}
              </Text>
            </Pressable>
            <Text style={[styles.metaItem, { marginTop: 14 }]}>⌘N New · ⌘1–4 Views · ⇧⌘D Theme</Text>
          </View>

          <View style={styles.heroCalendar}>
            <SpiralCalendar
              year={view.year}
              month={view.month}
              today={today}
              baseCurrency="USD"
              groupsByDate={groups}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onPrevMonth={() => step(-1)}
              onNextMonth={() => step(1)}
              onEditSubscription={() => undefined}
            />
          </View>
        </View>
      </View>
    );
  }

  // Native iOS / Android onboarding screen (thumb-friendly, zero web marketing bloat)
  if (isNativeMobile) {
    return (
      <SafeAreaView style={styles.mobileAuthRoot}>
        <View style={styles.mobileAuthTop}>
          <View style={styles.navLeft}>
            <FlipdueLogo size={28} />
            <Text style={styles.brandName}>Flipdue</Text>
          </View>
          <Pressable
            onPress={toggleMode}
            hitSlop={10}
            style={({ pressed }) => [styles.themeBtn, pressed && { opacity: 0.78 }]}
            accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? (
              <Sun size={16} color={colors.text} strokeWidth={2} />
            ) : (
              <Moon size={16} color={colors.text} strokeWidth={2} />
            )}
          </Pressable>
        </View>

        <View style={styles.mobileAuthCenter}>
          <View style={styles.heroCalendar}>
            <SpiralCalendar
              year={view.year}
              month={view.month}
              today={today}
              baseCurrency="USD"
              groupsByDate={groups}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onPrevMonth={() => step(-1)}
              onNextMonth={() => step(1)}
              onEditSubscription={() => undefined}
            />
          </View>
          <Text style={styles.mobileHeadline}>Every renewal,{"\n"}before it hits.</Text>
          <Text style={styles.mobileSub}>Your calm desk calendar for subscriptions & alerts.</Text>
        </View>

        <View style={styles.mobileAuthBottom}>
          {authError ? (
            <View style={[styles.noticeBox, { marginBottom: 12, marginTop: 0 }]}>
              <Text style={styles.noticeText}>{ERROR_TEXT[authError] ?? "Sign-in failed. Please try again."}</Text>
            </View>
          ) : null}
          {desktopAuthErr ? (
            <View style={[styles.noticeBox, { marginBottom: 12, marginTop: 0 }]}>
              <Text style={styles.noticeText}>{desktopAuthErr}</Text>
            </View>
          ) : null}
          <Pressable
            onPress={handleGoogleSignIn}
            disabled={desktopSigningIn}
            style={({ pressed }) => [styles.googleBtn, { width: "100%", height: 54 }, pressed && { opacity: 0.88 }]}
            accessibilityLabel="Continue with Google"
          >
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z" />
              <Path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.9-2.1-6.8-5H1.2v3.1A12 12 0 0 0 12 24z" />
              <Path fill="#FBBC05" d="M5.2 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4-3.1z" />
              <Path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.2 6.6l4 3.1c.9-2.9 3.6-4.9 6.8-4.9z" />
            </Svg>
            <Text style={[styles.googleBtnText, { fontSize: 16 }]}>
              {desktopSigningIn ? "Signing in…" : "Continue with Google"}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <ScrollView ref={scrollRef} style={styles.screen} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      {/* Top Navbar (Veylit-style clean editorial header) */}
      <View style={styles.navWrap}>
        <View style={styles.navLeft}>
          <FlipdueLogo size={28} />
          <Text style={styles.brandName}>Flipdue</Text>
          <View style={styles.versionPill}>
            <Text style={styles.versionText}>v2.0</Text>
          </View>
        </View>

        <View style={styles.navRight}>
          {isMid ? (
            <Pressable onPress={() => Linking.openURL(REPO_URL)} style={styles.navLink}>
              <Text style={styles.navLinkText}>GitHub</Text>
            </Pressable>
          ) : null}
          {isMid ? (
            <Pressable onPress={scrollToDownloads} style={styles.navLink}>
              <Text style={styles.navLinkText}>Downloads</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={toggleMode}
            hitSlop={8}
            style={({ pressed }) => [styles.themeBtn, pressed && { opacity: 0.78 }]}
            accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? (
              <Sun size={15} color={colors.text} strokeWidth={2} />
            ) : (
              <Moon size={15} color={colors.text} strokeWidth={2} />
            )}
          </Pressable>
          <Pressable
            onPress={enterApp}
            style={({ pressed }) => [styles.navCta, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.navCtaText}>{onOpenApp ? "Open app" : "Sign in"}</Text>
          </Pressable>
        </View>
      </View>

      {/* Hero Section — Live Interactive Flipbook Calendar is the Moat */}
      <View style={[styles.hero, isWide && styles.heroWide]}>
        <View style={[styles.heroLeft, isWide && styles.heroLeftWide]}>
          <View style={styles.eyebrowPill}>
            <View style={styles.eyebrowDot} />
            <Text style={styles.eyebrowText}>{HERO[visitor].eyebrow}</Text>
          </View>

          <Text role="heading" {...({ "aria-level": 1 } as object)} style={[styles.heroTitle, isWide && styles.heroTitleWide, !isWide && { textAlign: "center" }]}>
            Every renewal,{"\n"}before it hits.
          </Text>

          <Text style={[styles.heroCopy, !isWide && { textAlign: "center" }]}>
            {HERO[visitor].copy}
          </Text>

          {authError ? (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>{ERROR_TEXT[authError] ?? "Sign-in failed. Please try again."}</Text>
            </View>
          ) : oauthConfigured === false ? (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>
                Google OAuth is almost ready. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on your Cloudflare Worker
                {callbackUrl ? ` and add ${callbackUrl} to Authorized Redirect URIs.` : "."}
              </Text>
            </View>
          ) : null}

          <View style={[styles.ctaRow, !isWide && { justifyContent: "center" }]}>
            {(() => {
              const signIn = (
                <Pressable
                  key="signin"
                  onPress={enterApp}
                  style={({ pressed }) => [appFirst ? styles.dlBtn : styles.googleBtn, pressed && { opacity: 0.88 }]}
                  accessibilityLabel={onOpenApp ? "Open Flipdue" : "Continue with Google"}
                >
                  {onOpenApp ? null : (
                  <Svg width={17} height={17} viewBox="0 0 24 24">
                    <Path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z" />
                    <Path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.9-2.1-6.8-5H1.2v3.1A12 12 0 0 0 12 24z" />
                    <Path fill="#FBBC05" d="M5.2 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4-3.1z" />
                    <Path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.2 6.6l4 3.1c.9-2.9 3.6-4.9 6.8-4.9z" />
                  </Svg>
                  )}
                  <Text style={appFirst ? styles.dlBtnText : styles.googleBtnText}>{onOpenApp ? "Open Flipdue" : "Continue with Google"}</Text>
                </Pressable>
              );
              const download = visitor === "ios" ? null : (
                <Pressable
                  key="download"
                  onPress={myDownload ? () => Linking.openURL(myDownload.url) : scrollToDownloads}
                  style={({ pressed }) => [appFirst ? styles.googleBtn : styles.dlBtn, pressed && { opacity: 0.78 }]}
                >
                  <Download size={16} color={appFirst ? colors.todayText : colors.text} strokeWidth={2.1} />
                  <Text style={appFirst ? styles.googleBtnText : styles.dlBtnText}>{myDownload?.label ?? "Get the apps"}</Text>
                </Pressable>
              );
              return appFirst ? [download, signIn] : [signIn, download];
            })()}
          </View>

          {visitor === "mac" ? (
          <Pressable
            onPress={copyBrew}
            style={({ pressed }) => [styles.brewBar, pressed && { opacity: 0.85 }, !isWide && { alignSelf: "center" }]}
          >
            <Text style={styles.brewPrompt}>$</Text>
            <Text style={styles.brewText} numberOfLines={1}>
              {BREW_CMD}
            </Text>
            <View style={styles.brewCopyPill}>
              {copiedBrew ? (
                <Check size={12} color={colors.paidGreen} strokeWidth={2.5} />
              ) : (
                <Copy size={12} color={colors.textSecondary} strokeWidth={2.2} />
              )}
              <Text style={[styles.brewCopyText, copiedBrew && { color: colors.paidGreen }]}>
                {copiedBrew ? "Copied" : "Copy"}
              </Text>
            </View>
          </Pressable>
          ) : null}

          <Text style={[styles.metaItem, { marginTop: 14 }]}>Try flipping the calendar {isWide ? "→" : "↓"}</Text>
        </View>

        {/* Live playable spiral-bound calendar — kept 100% intact as the moat */}
        <View style={styles.heroCalendar}>
          <SpiralCalendar
            year={view.year}
            month={view.month}
            today={today}
            baseCurrency="USD"
            groupsByDate={groups}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onPrevMonth={() => step(-1)}
            onNextMonth={() => step(1)}
            onEditSubscription={() => undefined}
          />
          <Text style={styles.calendarHint}>Tap any icon stack or turn the month page</Text>
        </View>
      </View>

      <Stories wide={isWide} android={visitor === "android"} />

      {/* Launch Film Section */}
      <View style={styles.section}>
        <Text style={styles.sectionEyebrow}>Launch film</Text>
        <Text style={styles.sectionTitle} role="heading" {...({ "aria-level": 2 } as object)}>See Flipdue in under a minute.</Text>

        {Platform.OS === "web" ? (
          <>
            <View style={styles.videoFrame}>
              {/* @ts-ignore web video element */}
              <video
                controls
                playsInline
                preload="metadata"
                poster="/flipdue-launch-poster.jpg"
                style={{
                  width: "100%",
                  display: "block",
                  aspectRatio: "16 / 9",
                  backgroundColor: "#09090B",
                  borderRadius: 22,
                }}
              >
                <source src="/flipdue-launch.mp4" type="video/mp4" />
              </video>
            </View>
            <Text
              style={[styles.footerLink, { marginTop: 12, textAlign: "center" }]}
              accessibilityRole="link"
              // @ts-ignore renders a real anchor on web
              href="/video"
            >
              Open the video on its own page →
            </Text>
          </>
        ) : (
          <Pressable
            onPress={() => Linking.openURL(`${getApiBaseUrl()}/flipdue-launch.mp4`)}
            style={({ pressed }) => [styles.dlCard, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.featureTitle}>Watch the launch video (1080p)</Text>
            <Text style={styles.featureDesc}>Opens the 49-second narrated video in your browser.</Text>
            <Text style={styles.dlAction}>Watch film →</Text>
          </Pressable>
        )}
      </View>

      <View
        style={styles.section}
        onLayout={(e) => {
          downloadsY.current = e.nativeEvent.layout.y;
        }}
      >
        <Text style={styles.sectionEyebrow}>Get Flipdue</Text>
        <Text style={styles.sectionTitle} role="heading" {...({ "aria-level": 2 } as object)}>Each app does a little more.</Text>
        <Platforms wide={isMid} onSignIn={enterApp} />
      </View>

      {/* FAQ Accordion */}
      <View style={styles.section}>
        <Text style={styles.sectionEyebrow}>Questions</Text>
        <Text style={styles.sectionTitle} role="heading" {...({ "aria-level": 2 } as object)}>Frequently asked.</Text>

        <View style={styles.faqCard}>
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <React.Fragment key={item.q}>
                {idx > 0 ? <View style={styles.faqDivider} /> : null}
                <Pressable onPress={() => setOpenFaq(isOpen ? null : idx)} style={styles.faqRow}>
                  <View style={styles.faqHeader}>
                    <Text style={styles.faqQ}>{item.q}</Text>
                    <ChevronDown
                      size={16}
                      color={colors.textMuted}
                      style={{ transform: [{ rotate: isOpen ? "180deg" : "0deg" }] }}
                    />
                  </View>
                  {isOpen ? <Text style={styles.faqA}>{item.a}</Text> : null}
                </Pressable>
              </React.Fragment>
            );
          })}
        </View>
      </View>

      {/* Minimal Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>Flipdue 2.0 · Free & self-hostable on Cloudflare Workers + D1 · flipdue.xyz</Text>
        {SITE_PAGES.map(([path, label]) => (
          <Text
            key={path}
            style={styles.footerLink}
            accessibilityRole="link"
            // @ts-ignore renders a real anchor on web
            href={Platform.OS === "web" ? path : undefined}
            onPress={Platform.OS === "web" ? undefined : () => Linking.openURL(`${getApiBaseUrl()}${path}`)}
          >
            {label}
          </Text>
        ))}
        <Pressable onPress={() => Linking.openURL(REPO_URL)}>
          <Text style={styles.footerLink}>GitHub</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const createStyles = (COLORS: ThemeColors, SHADOWS: ReturnType<typeof import("../theme").getShadows>, isDark: boolean) =>
  StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    alignItems: "center",
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 60,
  },
  navWrap: {
    width: "100%",
    maxWidth: 980,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 42,
  },
  navLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COLORS.todayBg,
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: {
    fontSize: 16.5,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  versionPill: {
    backgroundColor: COLORS.pillBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  versionText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  navRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  navLink: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  navLinkText: {
    fontSize: 13.5,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  themeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.pillBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  navCta: {
    backgroundColor: COLORS.todayBg,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  navCtaText: {
    color: COLORS.todayText,
    fontSize: 13,
    fontWeight: "600",
  },
  hero: {
    width: "100%",
    maxWidth: 980,
    alignItems: "center",
    gap: 44,
    marginBottom: 60,
  },
  heroWide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 56,
  },
  heroLeft: {
    width: "100%",
    maxWidth: 500,
    alignItems: "center",
  },
  heroLeftWide: {
    flex: 1,
    alignItems: "flex-start",
  },
  eyebrowPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: COLORS.bgSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 18,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.paidGreen,
  },
  eyebrowText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  heroTitle: {
    fontSize: 38,
    lineHeight: 42,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -1.4,
  },
  heroTitleWide: {
    fontSize: 52,
    lineHeight: 56,
    letterSpacing: -2,
  },
  heroCopy: {
    marginTop: 16,
    fontSize: 16,
    lineHeight: 24,
    color: COLORS.textSecondary,
    maxWidth: 460,
  },
  noticeBox: {
    width: "100%",
    marginTop: 16,
    padding: 12,
    borderRadius: 14,
    backgroundColor: COLORS.warnAmberBg,
    borderWidth: 1,
    borderColor: isDark ? "rgba(245, 158, 11, 0.35)" : "#FDE68A",
  },
  noticeText: {
    fontSize: 13,
    lineHeight: 18,
    color: isDark ? "#FCD34D" : "#92400E",
  },
  ctaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 26,
    width: "100%",
  },
  googleBtn: {
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: COLORS.todayBg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  googleBtnText: {
    color: COLORS.todayText,
    fontSize: 14.5,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  dlBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  dlBtnText: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: "600",
  },
  brewBar: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.pillBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingLeft: 13,
    paddingRight: 6,
    paddingVertical: 6,
    maxWidth: "100%",
  },
  brewPrompt: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.textMuted,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  brewText: {
    fontSize: 12.5,
    color: COLORS.text,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
    flexShrink: 1,
  },
  brewCopyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  brewCopyText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  metaStrip: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
  },
  metaItem: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
  metaDot: {
    fontSize: 12,
    color: COLORS.textFaint,
  },
  heroCalendar: {
    width: "100%",
    maxWidth: 342,
    alignItems: "center",
    zIndex: 20,
  },
  calendarHint: {
    marginTop: 18,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  section: {
    width: "100%",
    maxWidth: 980,
    marginBottom: 56,
  },
  sectionEyebrow: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.9,
    marginBottom: 22,
  },
  videoFrame: {
    width: "100%",
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#09090B",
    borderWidth: 1,
    borderColor: COLORS.border,
    ...(SHADOWS.card as object),
  },
  featureTitle: {
    fontSize: 15.5,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  featureDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginTop: 5,
  },
  dlCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...(SHADOWS.card as object),
  },
  dlAction: {
    marginTop: 14,
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.text,
  },
  faqCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    ...(SHADOWS.card as object),
  },
  faqRow: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  faqHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  faqQ: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.text,
    flex: 1,
  },
  faqA: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  faqDivider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginHorizontal: 20,
  },
  footer: {
    width: "100%",
    maxWidth: 980,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
    paddingTop: 22,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  footerText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  footerLink: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.text,
  },
  desktopAuthRoot: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  desktopDragBar: {
    height: 44,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingHorizontal: 18,
  },
  desktopDragRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  desktopAuthBody: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 48,
    paddingBottom: 32,
    gap: 64,
  },
  desktopAuthLeft: {
    maxWidth: 400,
    flex: 1,
  },
  desktopBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 24,
  },
  desktopBrandTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.6,
  },
  desktopHeadline: {
    fontSize: 44,
    lineHeight: 48,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -1.6,
  },
  desktopSub: {
    marginTop: 14,
    marginBottom: 26,
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.textSecondary,
  },
  mobileAuthRoot: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 20,
    justifyContent: "space-between",
  },
  mobileAuthTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  mobileAuthCenter: {
    alignItems: "center",
    gap: 18,
  },
  mobileHeadline: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -1.1,
    textAlign: "center",
    marginTop: 6,
  },
  mobileSub: {
    fontSize: 14.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: "center",
    maxWidth: 280,
  },
  mobileAuthBottom: {
    width: "100%",
  },
});
