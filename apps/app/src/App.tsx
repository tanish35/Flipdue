import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as ExpoLinking from "expo-linking";
import {
  BarChart3,
  Calendar as CalendarIcon,
  ChevronLeft,
  Info,
  List,
  Moon,
  Plus,
  Settings as SettingsIcon,
  Sun,
} from "lucide-react-native";
import {
  computeStats,
  daysInMonth,
  formatDateParts,
  formatMoney,
  groupOccurrencesByDate,
  occurrencesInRange,
  parseDate,
  todayInTimezone,
  type ExchangeRatesPayload,
  type GroupedDayRenewals,
  type Subscription,
  type SubscriptionInput,
  type UpcomingSortMode,
  type UserProfile,
} from "@cadence/shared";
import { api, ApiError } from "./lib/api";
import { ThemeProvider, useTheme } from "./lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "./theme";
import { LoginScreen } from "./components/LoginScreen";
import { SpiralCalendar } from "./components/SpiralCalendar";
import { UpcomingList } from "./components/UpcomingList";
import { SubscriptionsListView } from "./components/SubscriptionsListView";
import { StatsView } from "./components/StatsView";
import { SettingsView } from "./components/SettingsView";
import { SubscriptionModal } from "./components/SubscriptionModal";

type TabId = "calendar" | "list" | "stats" | "settings";

const TABS = [
  { id: "calendar", Icon: CalendarIcon, label: "Calendar" },
  { id: "list", Icon: List, label: "List" },
  { id: "stats", Icon: BarChart3, label: "Stats" },
  { id: "settings", Icon: SettingsIcon, label: "Settings" },
] as const;

const TAB_ORDER: TabId[] = ["calendar", "list", "stats", "settings"];
const DOCK_BTN_W = 44;
const DOCK_GAP = 4;

const TAB_TITLES: Record<TabId, string> = {
  calendar: "Subscriptions",
  list: "All subscriptions",
  stats: "Insights",
  settings: "Settings",
};

export default function App() {
  return (
    <ThemeProvider>
      <FlipdueApp />
    </ThemeProvider>
  );
}

function FlipdueApp() {
  const { width } = useWindowDimensions();
  const isWide = width >= 920;
  const { colors, shadows, isDark, toggleMode } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [rates, setRates] = useState<ExchangeRatesPayload | null>(null);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [oauthConfigured, setOauthConfigured] = useState<boolean | null>(null);
  const [callbackUrl, setCallbackUrl] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [gcalBanner, setGcalBanner] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const [activeTab, setActiveTab] = useState<TabId>("calendar");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<UpcomingSortMode>("date");

  const [modalVisible, setModalVisible] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);

  const deviceTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }, []);

  const today = useMemo(() => todayInTimezone(user?.timezone || deviceTz), [user?.timezone, deviceTz]);
  const initialDate = useMemo(() => parseDate(today), [today]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  // Keeps the hero spend + right-side Upcoming list locked to the outgoing month
  // until the calendar's flipbook page turn finishes, then crossfades cleanly.
  const [summaryYear, setSummaryYear] = useState(initialDate.year);
  const [summaryMonth, setSummaryMonth] = useState(initialDate.month);
  const summaryFade = useRef(new Animated.Value(1)).current;

  // Smooth sliding black indicator in the bottom dock + aesthetic screen transitions
  const prevTabIdx = useRef(0);
  const dockPillX = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const screenSlideX = useRef(new Animated.Value(0)).current;
  const screenScale = useRef(new Animated.Value(1)).current;
  const titleOpacity = useRef(new Animated.Value(1)).current;

  const switchTab = useCallback(
    (next: TabId) => {
      setSelectedDate(null);
      if (next === activeTab) return;
      const nextIdx = TAB_ORDER.indexOf(next);
      const direction = nextIdx > prevTabIdx.current ? 1 : -1;
      prevTabIdx.current = nextIdx;

      // Glide the black pill smoothly with a crisp tactile spring
      Animated.spring(dockPillX, {
        toValue: nextIdx * (DOCK_BTN_W + DOCK_GAP),
        damping: 20,
        stiffness: 290,
        mass: 0.65,
        useNativeDriver: true,
      }).start();

      // Prepare screen transition and swap tab
      screenOpacity.setValue(0);
      screenSlideX.setValue(direction * 22);
      screenScale.setValue(0.985);
      titleOpacity.setValue(0);

      // Sync summary month cleanly when returning to Calendar
      if (next === "calendar") {
        setSummaryYear(viewYear);
        setSummaryMonth(viewMonth);
        summaryFade.setValue(1);
      }

      setActiveTab(next);

      requestAnimationFrame(() => {
        Animated.parallel([
          Animated.timing(screenOpacity, {
            toValue: 1,
            duration: 240,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(screenSlideX, {
            toValue: 0,
            damping: 24,
            stiffness: 260,
            mass: 0.7,
            useNativeDriver: true,
          }),
          Animated.timing(screenScale, {
            toValue: 1,
            duration: 240,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(titleOpacity, {
            toValue: 1,
            duration: 220,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]).start();
      });
    },
    [activeTab, dockPillX, screenOpacity, screenScale, screenSlideX, titleOpacity, viewYear, viewMonth, summaryFade],
  );

  // Sync dock pill position if activeTab is set programmatically (e.g. OAuth return URL)
  useEffect(() => {
    const idx = TAB_ORDER.indexOf(activeTab);
    prevTabIdx.current = idx;
    Animated.spring(dockPillX, {
      toValue: idx * (DOCK_BTN_W + DOCK_GAP),
      damping: 20,
      stiffness: 290,
      mass: 0.65,
      useNativeDriver: true,
    }).start();
  }, [activeTab, dockPillX]);

  const handleTurnEnd = useCallback(
    (newYear: number, newMonth: number) => {
      if (newYear === summaryYear && newMonth === summaryMonth) return;
      Animated.timing(summaryFade, {
        toValue: 0,
        duration: 120,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        setSummaryYear(newYear);
        setSummaryMonth(newMonth);
        Animated.timing(summaryFade, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      });
    },
    [summaryYear, summaryMonth, summaryFade],
  );

  const loadWorkspace = useCallback(async () => {
    try {
      const [meRes, subRes] = await Promise.all([api.me(), api.listSubscriptions()]);
      setUser(meRes.user);
      setRates(meRes.rates);
      setSubscriptions(subRes.subscriptions);
      setAuthError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        const status = await api.authStatus().catch(() => null);
        if (status) {
          setOauthConfigured(status.configured);
          setCallbackUrl(status.callbackUrl);
        }
      }
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const errParam = params.get("authError");
      const tabParam = params.get("tab");
      const gcalParam = params.get("gcal");
      const gcalMsg = params.get("gcalMsg");
      let dirty = false;
      if (errParam) {
        setAuthError(errParam);
        params.delete("authError");
        dirty = true;
      }
      if (tabParam === "settings") {
        setActiveTab("settings");
        params.delete("tab");
        dirty = true;
      }
      if (gcalParam) {
        setActiveTab("settings");
        setGcalBanner(
          gcalParam === "connected"
            ? "Google Calendar connected and synced."
            : gcalParam === "cancelled"
              ? "Google Calendar connection was cancelled."
              : gcalMsg || "Could not connect Google Calendar.",
        );
        params.delete("gcal");
        params.delete("gcalMsg");
        dirty = true;
      }
      if (dirty) {
        const clean = params.toString();
        window.history.replaceState({}, "", `${window.location.pathname}${clean ? `?${clean}` : ""}`);
      }
    }
    loadWorkspace();
  }, [loadWorkspace]);

  // Handle native/desktop deep-link OAuth callbacks (cadence://auth?code=... or cadence://gcal?gcal=...)
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = ExpoLinking.addEventListener("url", async ({ url }) => {
      const parsed = ExpoLinking.parse(url);
      const code = parsed.queryParams?.code;
      if (typeof code === "string") {
        await api.exchangeNativeCode(code);
        await loadWorkspace();
        return;
      }
      const gcalStatus = parsed.queryParams?.gcal;
      if (typeof gcalStatus === "string") {
        setActiveTab("settings");
        const msg = parsed.queryParams?.msg;
        setGcalBanner(
          gcalStatus === "connected"
            ? "Google Calendar connected and synced."
            : gcalStatus === "cancelled"
              ? "Google Calendar connection was cancelled."
              : typeof msg === "string"
                ? msg
                : "Could not connect Google Calendar.",
        );
      }
    });
    return () => sub.remove();
  }, [loadWorkspace]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [activeTab]);

  const baseCurrency = user?.baseCurrency ?? "USD";

  const monthStart = formatDateParts(viewYear, viewMonth, 1);
  const monthEnd = formatDateParts(viewYear, viewMonth, daysInMonth(viewYear, viewMonth));

  const monthOccurrences = useMemo(
    () => occurrencesInRange(subscriptions, monthStart, monthEnd, today, baseCurrency, rates),
    [subscriptions, monthStart, monthEnd, today, baseCurrency, rates],
  );

  const groupsByDate = useMemo(() => {
    const map = new Map<string, GroupedDayRenewals>();
    for (const g of groupOccurrencesByDate(monthOccurrences)) {
      map.set(g.date, g);
    }
    return map;
  }, [monthOccurrences]);

  // Summary / Upcoming month trails behind the calendar flipbook turn until it settles
  const summaryStart = formatDateParts(summaryYear, summaryMonth, 1);
  const summaryEnd = formatDateParts(summaryYear, summaryMonth, daysInMonth(summaryYear, summaryMonth));
  const summaryOccurrences = useMemo(
    () => occurrencesInRange(subscriptions, summaryStart, summaryEnd, today, baseCurrency, rates),
    [subscriptions, summaryStart, summaryEnd, today, baseCurrency, rates],
  );
  const upcomingGroups = useMemo(() => {
    return groupOccurrencesByDate(summaryOccurrences).filter((g) => g.date >= today && g.hasUnpaid);
  }, [summaryOccurrences, today]);

  const stats = useMemo(
    () =>
      computeStats(
        subscriptions,
        summaryYear,
        summaryMonth,
        today,
        baseCurrency,
        user?.monthlyBudget ?? null,
        rates,
      ),
    [subscriptions, summaryYear, summaryMonth, today, baseCurrency, user?.monthlyBudget, rates],
  );

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSaveSub = async (input: SubscriptionInput, editingId?: string) => {
    if (editingId) {
      const res = await api.updateSubscription(editingId, input);
      setSubscriptions((prev) => prev.map((s) => (s.id === editingId ? res.subscription : s)));
    } else {
      const res = await api.createSubscription(input);
      setSubscriptions((prev) => [...prev, res.subscription]);
    }
  };

  const handleDeleteSub = async (id: string) => {
    await api.deleteSubscription(id);
    setSubscriptions((prev) => prev.filter((s) => s.id !== id));
  };

  const handleMarkPaid = async (id: string) => {
    const res = await api.markPaid(id);
    setSubscriptions((prev) => prev.map((s) => (s.id === id ? res.subscription : s)));
  };

  const openNewModal = () => {
    setEditingSub(null);
    setModalVisible(true);
  };

  const openEditModal = (sub: Subscription) => {
    setEditingSub(sub);
    setModalVisible(true);
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setSubscriptions([]);
    setActiveTab("calendar");
    const status = await api.authStatus().catch(() => null);
    if (status) {
      setOauthConfigured(status.configured);
      setCallbackUrl(status.callbackUrl);
    }
  };

  if (booting) {
    return (
      <View style={styles.loadingScreen}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <ActivityIndicator size="small" color={colors.text} />
      </View>
    );
  }

  if (!user) {
    return (
      <>
        <StatusBar style={isDark ? "light" : "dark"} />
        <LoginScreen
          authError={authError}
          oauthConfigured={oauthConfigured}
          callbackUrl={callbackUrl}
          today={today}
          onNativeLoginSuccess={loadWorkspace}
        />
      </>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style={isDark ? "light" : "dark"} />

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, isWide && styles.scrollContentWide]}
        showsVerticalScrollIndicator={false}
      >
        {/* Clean Minimal Top Bar matching the video */}
        <View
          style={[
            styles.topBar,
            isWide && { maxWidth: activeTab === "calendar" || activeTab === "stats" ? 784 : 480 },
          ]}
        >
          <Pressable
            onPress={() => {
              if (activeTab !== "calendar") {
                switchTab("calendar");
              } else {
                const nowParts = parseDate(today);
                setViewYear(nowParts.year);
                setViewMonth(nowParts.month);
                setSelectedDate(null);
              }
            }}
            hitSlop={12}
            style={[styles.topIconBtn, { marginLeft: -12 }]}
            accessibilityLabel={activeTab !== "calendar" ? "Back to calendar" : "Jump to current month"}
          >
            <ChevronLeft size={30} color={colors.iconMuted} strokeWidth={1.4} />
          </Pressable>

          <Animated.Text style={[styles.topTitle, { opacity: titleOpacity }]}>{TAB_TITLES[activeTab]}</Animated.Text>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 2, marginRight: -10 }}>
            <Pressable
              onPress={toggleMode}
              hitSlop={10}
              style={styles.topIconBtn}
              accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? (
                <Sun size={19} color={colors.iconMuted} strokeWidth={1.8} />
              ) : (
                <Moon size={19} color={colors.iconMuted} strokeWidth={1.8} />
              )}
            </Pressable>
            <Pressable
              onPress={() => switchTab(activeTab === "stats" ? "calendar" : "stats")}
              hitSlop={12}
              style={styles.topIconBtn}
              accessibilityLabel="Spending insights"
            >
              <Info size={22} color={colors.iconMuted} strokeWidth={1.7} />
            </Pressable>
          </View>
        </View>

        <Animated.View
          style={[
            styles.screenTransitionWrap,
            {
              opacity: screenOpacity,
              transform: [{ translateX: screenSlideX }, { scale: screenScale }],
            },
          ]}
        >
        {/* Calendar Home Screen (Faithful to Video) */}
        {activeTab === "calendar" ? (
          <View style={[styles.calendarPage, isWide && styles.calendarPageWide]}>
            <View style={isWide ? styles.wideLeftCol : styles.singleCol}>
              {/* Hero Remaining Metric */}
              <Animated.View style={[styles.heroBlock, { opacity: summaryFade }]}>
                <Text style={[styles.heroAmount, TABULAR_NUMS]}>
                  {formatMoney(stats.remainingThisMonth, baseCurrency)}
                </Text>
                <Text style={styles.heroSubtitle}>Remaining this month</Text>
              </Animated.View>

              {/* Signature Tactile Spiral-Bound Desk Calendar */}
              <SpiralCalendar
                year={viewYear}
                month={viewMonth}
                today={today}
                baseCurrency={baseCurrency}
                groupsByDate={groupsByDate}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onTurnEnd={handleTurnEnd}
                onEditSubscription={openEditModal}
              />
            </View>

            <Animated.View style={[isWide ? styles.wideRightCol : styles.singleCol, { opacity: summaryFade }]}>
              <UpcomingList
                groups={upcomingGroups}
                today={today}
                baseCurrency={baseCurrency}
                sortMode={sortMode}
                onChangeSort={setSortMode}
                onFocusDate={(d) => {
                  // The popover is anchored to the calendar, so bring it into view first.
                  scrollRef.current?.scrollTo({ y: 0, animated: false });
                  setSelectedDate(d);
                }}
                onEditSubscription={openEditModal}
                onAddNew={openNewModal}
              />
            </Animated.View>
          </View>
        ) : null}

        {activeTab === "list" ? (
          <View style={styles.innerPage}>
            <SubscriptionsListView
              subscriptions={subscriptions}
              today={today}
              onEdit={openEditModal}
              onAddNew={openNewModal}
            />
          </View>
        ) : null}

        {activeTab === "stats" ? (
          <View style={[styles.innerPage, isWide && { maxWidth: 784 }]}>
            <StatsView
              stats={stats}
              subscriptions={subscriptions}
              viewYear={summaryYear}
              viewMonth={summaryMonth}
              today={today}
              rates={rates}
              onEditSubscription={openEditModal}
              onOpenSettings={() => switchTab("settings")}
            />
          </View>
        ) : null}

        {activeTab === "settings" ? (
          <View style={styles.innerPage}>
            <SettingsView
              user={user}
              subscriptionCount={subscriptions.length}
              gcalBanner={gcalBanner}
              onUserUpdated={(updated) => setUser(updated)}
              onDataImported={loadWorkspace}
              onLogout={handleLogout}
            />
          </View>
        ) : null}
        </Animated.View>
      </ScrollView>

      {/* Subtle floating bottom pill navigation dock + smoothly sliding black marker */}
      <View style={styles.dockContainer} pointerEvents="box-none">
        <View style={[styles.dock, shadows.dock]}>
          {/* Sliding selection indicator */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.dockIndicator,
              {
                transform: [{ translateX: dockPillX }],
              },
            ]}
          />
          {TABS.map(({ id, Icon, label }) => {
            const active = activeTab === id;
            return (
              <Pressable
                key={id}
                onPress={() => switchTab(id)}
                style={styles.dockBtn}
                accessibilityLabel={label}
                accessibilityState={{ selected: active }}
              >
                <Icon
                  size={19}
                  color={active ? colors.todayText : colors.textSecondary}
                  strokeWidth={active ? 2.2 : 1.9}
                />
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={openNewModal}
          style={({ pressed }) => [styles.fab, shadows.dock, pressed && { transform: [{ scale: 0.94 }] }]}
          accessibilityLabel="Add subscription"
        >
          <Plus size={22} color={colors.todayText} strokeWidth={2.4} />
        </Pressable>
      </View>

      <SubscriptionModal
        visible={modalVisible}
        editing={editingSub}
        defaultCurrency={baseCurrency}
        today={today}
        onClose={() => setModalVisible(false)}
        onSave={handleSaveSub}
        onDelete={handleDeleteSub}
        onMarkPaid={handleMarkPaid}
      />
    </SafeAreaView>
  );
}

const createStyles = (COLORS: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: Platform.OS === "web" ? 20 : 8,
    paddingBottom: 112,
  },
  scrollContentWide: {
    paddingHorizontal: 36,
    paddingTop: 28,
  },
  topBar: {
    width: "100%",
    maxWidth: 382,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
    zIndex: 10,
  },
  topIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  screenTransitionWrap: {
    width: "100%",
    alignItems: "center",
    zIndex: 20,
  },
  calendarPage: {
    width: "100%",
    maxWidth: 382,
    // A turning page passes in front of the top bar.
    zIndex: 20,
    alignItems: "center",
  },
  calendarPageWide: {
    maxWidth: 784,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 72,
  },
  singleCol: {
    width: "100%",
  },
  wideLeftCol: {
    width: 342,
    flexShrink: 0,
  },
  wideRightCol: {
    flex: 1,
    maxWidth: 370,
    paddingTop: 98,
  },
  heroBlock: {
    alignItems: "center",
    marginBottom: 48,
  },
  heroAmount: {
    fontSize: 46,
    lineHeight: 56,
    fontWeight: "600",
    color: COLORS.text,
    letterSpacing: -1,
  },
  heroSubtitle: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: "400",
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  innerPage: {
    width: "100%",
    maxWidth: 480,
  },
  dockContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: Platform.OS === "ios" ? 28 : 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    zIndex: 50,
  },
  dock: {
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
    backgroundColor: isDark ? "rgba(24, 24, 30, 0.94)" : "rgba(255, 255, 255, 0.96)",
    borderRadius: 999,
    padding: 5,
    gap: DOCK_GAP,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dockIndicator: {
    position: "absolute",
    top: 5,
    left: 5,
    width: DOCK_BTN_W,
    height: 40,
    borderRadius: 999,
    backgroundColor: COLORS.todayBg,
  },
  dockBtn: {
    width: DOCK_BTN_W,
    height: 40,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  fab: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.todayBg,
    alignItems: "center",
    justifyContent: "center",
  },
});
