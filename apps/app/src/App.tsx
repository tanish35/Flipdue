import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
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
  Users,
  House,
} from "lucide-react-native";
import {
  computeStats,
  daysInMonth,
  formatDateParts,
  groupOccurrencesByDate,
  diffDays,
  occurrencesInRange,
  parseDate,
  todayInTimezone,
  upcomingCancellations,
  addDays,
  stepRenewalDate,
  type CatalogService,
  type ExchangeRatesPayload,
  type GroupedDayRenewals,
  type Member,
  type Due,
  type Subscription,
  type SubscriptionInput,
  type VaultItem,
  type UpcomingSortMode,
  type UserProfile,
} from "@cadence/shared";
import { api, ApiError, type DuesResponse } from "./lib/api";
import { signOutOfGoogle } from "./lib/googleSignIn";
import { canScan } from "./lib/scan";
import { useScan } from "./lib/useScan";
import { useIdle } from "./lib/useIdle";
import { useVault } from "./lib/useVault";
import { VaultView } from "./components/VaultView";
import { VaultModal } from "./components/VaultModal";
import { useRadar } from "./lib/useRadar";
import { RadarCards } from "./components/RadarCard";
import { SettleCards } from "./components/SettleCard";
import { IdleSection } from "./components/IdleSection";
import type { ImportRow } from "./components/ScanSheets";
import { ImportSheet, SuggestionsSheet, subscriptionFor } from "./components/ScanSheets";
import { Choices, PillButton } from "./components/ui";
import { hapticLight, hapticSelection, hapticSuccess } from "./lib/haptics";
import { clearScheduledDeviceNotifications, configureMobileNotifications, syncDeviceNotifications } from "./lib/notifications";
import { isTauriEnvironment } from "./lib/storage";
import { ThemeProvider, useTheme } from "./lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "./theme";
import { FlipdueLogo } from "./components/FlipdueLogo";
import { UpdateBanner } from "./components/UpdateBanner";
import { WallpaperBackdrop } from "./components/WallpaperBackdrop";
import { LoginScreen } from "./components/LoginScreen";
import { SpiralCalendar } from "./components/SpiralCalendar";
import { UpcomingList } from "./components/UpcomingList";
import { RollingAmount } from "./components/RollingAmount";
import { SubscriptionsListView } from "./components/SubscriptionsListView";
import { StatsView } from "./components/StatsView";
import { SettingsView } from "./components/SettingsView";
import { SubscriptionModal } from "./components/SubscriptionModal";
import { HouseholdView, MembersContext, PersonPicker, subscriptionsFor, type PersonFilter } from "./components/household";

const NO_DUES: DuesResponse = { owed: [], mine: [], invites: [] };

type TabId = "calendar" | "list" | "stats" | "household" | "settings";

const TABS = [
  { id: "calendar", Icon: CalendarIcon, label: "Calendar" },
  { id: "list", Icon: List, label: "List" },
  { id: "stats", Icon: BarChart3, label: "Stats" },
  { id: "household", Icon: Users, label: "Household" },
  { id: "settings", Icon: SettingsIcon, label: "Settings" },
] as const;

const TAB_ORDER: TabId[] = ["calendar", "list", "stats", "household", "settings"];
const DOCK_BTN_W = 44;
const DOCK_GAP = 4;

const TAB_TITLES: Record<TabId, string> = {
  calendar: "Subscriptions",
  list: "All subscriptions",
  stats: "Insights",
  household: "Household",
  settings: "Settings",
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <FlipdueApp />
        <UpdateBanner />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function FlipdueApp() {
  const { width } = useWindowDimensions();
  const isDesktop = isTauriEnvironment();
  const isNativeMobile = Platform.OS === "ios" || Platform.OS === "android";
  const isWide = width >= 920 || (isDesktop && width >= 860);
  const { colors, shadows, isDark, toggleMode, glassActive } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark, glassActive), [colors, isDark, glassActive]);

  const [booting, setBooting] = useState(true);
  // On web the page's own loader (scripts/boot-loader.mjs) covers startup.
  useEffect(() => {
    if (booting || Platform.OS !== "web" || typeof document === "undefined") return;
    const loader = document.getElementById("boot");
    if (!loader) return;
    // Long enough on screen to read as a loader rather than a blink.
    setTimeout(() => {
      loader.classList.add("done");
      setTimeout(() => loader.remove(), 400);
    }, Math.max(0, 900 - performance.now()));
  }, [booting]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [rates, setRates] = useState<ExchangeRatesPayload | null>(null);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [dues, setDues] = useState<DuesResponse>(NO_DUES);
  const [emailAvailable, setEmailAvailable] = useState(false);
  const [personFilter, setPersonFilter] = useState<PersonFilter>("all");
  const [oauthConfigured, setOauthConfigured] = useState<boolean | null>(null);
  const [callbackUrl, setCallbackUrl] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [gcalBanner, setGcalBanner] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const [activeTab, setActiveTab] = useState<TabId>("calendar");
  // Signed-in web visitors can return to the homepage at /#home.
  const [showHome, setShowHome] = useState(
    () => Platform.OS === "web" && typeof window !== "undefined" && window.location.hash === "#home",
  );
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const sync = () => setShowHome(window.location.hash === "#home");
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  const openApp = () => {
    window.history.pushState({}, "", `${window.location.pathname}${window.location.search}`);
    setShowHome(false);
  };
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<UpcomingSortMode>("date");

  const [modalVisible, setModalVisible] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [draftSub, setDraftSub] = useState<SubscriptionInput | null>(null);
  const [editNote, setEditNote] = useState<string | null>(null);

  const deviceTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    } catch {
      return null;
    }
  }, []);

  const today = useMemo(() => todayInTimezone(user?.timezone || deviceTz || "UTC"), [user?.timezone, deviceTz]);
  const initialDate = useMemo(() => parseDate(today), [today]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  // The month shown by the hero spend and Upcoming list, which trails the calendar.
  const [summaryYear, setSummaryYear] = useState(initialDate.year);
  const [summaryMonth, setSummaryMonth] = useState(initialDate.month);
  const summaryFade = useRef(new Animated.Value(1)).current;
  const summaryShift = useRef(new Animated.Value(0)).current;
  const summaryRef = useRef(initialDate.year * 12 + initialDate.month);
  const reduceMotion = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        reduceMotion.current = enabled;
      })
      .catch(() => undefined);
  }, []);

  // Smooth sliding black indicator in the bottom dock + aesthetic screen transitions
  const prevTabIdx = useRef(0);
  const dockPillX = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const screenSlideX = useRef(new Animated.Value(0)).current;
  const screenScale = useRef(new Animated.Value(1)).current;
  const titleOpacity = useRef(new Animated.Value(1)).current;

  const loadDues = useCallback(async () => {
    setDues(await api.listDues());
  }, []);

  const switchTab = useCallback(
    (next: TabId) => {
      hapticSelection();
      setSelectedDate(null);
      if (next === "household") loadDues().catch(() => undefined);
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
        summaryRef.current = viewYear * 12 + viewMonth;
        summaryFade.setValue(1);
        summaryShift.setValue(0);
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
    [activeTab, dockPillX, screenOpacity, screenScale, screenSlideX, titleOpacity, viewYear, viewMonth, summaryFade, summaryShift, loadDues],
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

  // The hero figure and Upcoming list change over while the page is in the air:
  // the old month drifts out as the page lifts, the new one settles as it lands.
  useEffect(() => {
    const direction = viewYear * 12 + viewMonth >= summaryRef.current ? 1 : -1;
    const swap = () => {
      summaryRef.current = viewYear * 12 + viewMonth;
      setSummaryYear(viewYear);
      setSummaryMonth(viewMonth);
    };

    if (reduceMotion.current) {
      swap();
      return;
    }

    const move = (opacity: number, y: number, duration: number, easing: (t: number) => number) =>
      Animated.parallel([
        Animated.timing(summaryFade, { toValue: opacity, duration, easing, useNativeDriver: true }),
        Animated.timing(summaryShift, { toValue: y, duration, easing, useNativeDriver: true }),
      ]);
    const enter = () => move(1, 0, 560, Easing.out(Easing.cubic));

    let animation: Animated.CompositeAnimation;
    if (viewYear * 12 + viewMonth === summaryRef.current) {
      // Turned back before the swap: just return what is already showing.
      animation = enter();
      animation.start();
    } else {
      animation = move(0, -12 * direction, 380, Easing.inOut(Easing.quad));
      animation.start(({ finished }) => {
        if (!finished) return;
        swap();
        summaryShift.setValue(16 * direction);
        animation = enter();
        animation.start();
      });
    }
    return () => animation.stop();
  }, [viewYear, viewMonth, summaryFade, summaryShift]);

  const loadWorkspace = useCallback(async () => {
    try {
      const [meRes, subRes, memberRes] = await Promise.all([api.me(), api.listSubscriptions(), api.listMembers()]);
      // Reminders follow the timezone of the device in use.
      if (deviceTz && deviceTz !== meRes.user.timezone) {
        meRes.user = await api
          .updateSettings({ timezone: deviceTz })
          .then((res) => res.user)
          .catch(() => meRes.user);
      }
      setMembers(memberRes.members);
      setEmailAvailable(memberRes.emailAvailable);
      setUser(meRes.user);
      setRates(meRes.rates);
      setSubscriptions(subRes.subscriptions);
      setAuthError(null);
      // Payments are secondary: the calendar still loads without them.
      loadDues().catch(() => undefined);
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
  }, [loadDues, deviceTz]);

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

  // A removed member can't stay selected.
  const activeFilter = personFilter === "you" || members.some((m) => m.id === personFilter) ? personFilter : "all";
  const shown = useMemo(() => subscriptionsFor(subscriptions, activeFilter), [subscriptions, activeFilter]);

  const monthOccurrences = useMemo(
    () => occurrencesInRange(shown, monthStart, monthEnd, today, baseCurrency, rates),
    [shown, monthStart, monthEnd, today, baseCurrency, rates],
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
    () => occurrencesInRange(shown, summaryStart, summaryEnd, today, baseCurrency, rates),
    [shown, summaryStart, summaryEnd, today, baseCurrency, rates],
  );
  const upcomingGroups = useMemo(() => {
    return groupOccurrencesByDate(summaryOccurrences).filter((g) => g.date >= today && g.hasUnpaid);
  }, [summaryOccurrences, today]);

  const upcomingCancels = useMemo(
    () => upcomingCancellations(shown, today).filter((s) => diffDays(today, s.cancellationDate!) <= 30),
    [shown, today],
  );

  const vault = useVault(user?.id ?? null, members);
  const [listSegment, setListSegment] = useState<"payments" | "documents">("payments");
  // null = closed; { item: null } = adding a new one.
  const [vaultModal, setVaultModal] = useState<{ item: VaultItem | null } | null>(null);
  const openDocument = (item: VaultItem | null) => {
    hapticLight();
    setVaultModal({ item });
  };
  const expiringSoon = useMemo(
    () =>
      vault.items.filter(
        (item) =>
          diffDays(today, item.expiresOn) <= 30 &&
          (activeFilter === "all" || (item.memberId ?? "you") === activeFilter),
      ),
    [vault.items, today, activeFilter],
  );

  const radar = useRadar(Boolean(user), subscriptions, dues.owed, today);
  useEffect(() => {
    if (radar.hasCredits) loadDues().catch(() => undefined);
  }, [radar.hasCredits, loadDues]);

  // Configure native mobile notifications once on mount
  useEffect(() => {
    configureMobileNotifications().catch(() => undefined);
  }, []);

  const unused = useIdle(subscriptions, today);
  const idleById = useMemo(
    () => Object.fromEntries(unused.idle.map((i) => [i.subscription.id, i.days])),
    [unused.idle],
  );

  // Keep native device notifications synced on Android/iOS, macOS/Windows, and web
  useEffect(() => {
    if (!user) return;
    const run = () => {
      syncDeviceNotifications(subscriptions, user, today, idleById).catch(() => undefined);
    };
    run();
    // Desktop & web check every minute while open so timed alerts fire without reopening
    if (Platform.OS === "web") {
      const id = setInterval(run, 60 * 1000);
      return () => clearInterval(id);
    }
    return undefined;
  }, [user?.id, user?.reminderHour, user?.reminderMinute, user?.timezone, subscriptions, today, idleById]);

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

  const shownRemaining = useMemo(
    () => computeStats(shown, summaryYear, summaryMonth, today, baseCurrency, null, rates).remainingThisMonth,
    [shown, summaryYear, summaryMonth, today, baseCurrency, rates],
  );

  const handlePrevMonth = () => {
    hapticLight();
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    hapticLight();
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
    hapticSuccess();
  };

  const handleDeleteSub = async (id: string) => {
    await api.deleteSubscription(id);
    setSubscriptions((prev) => prev.filter((s) => s.id !== id));
    hapticLight();
  };

  // A reminder for the day before it next charges, listed under "Cancel soon".
  const handlePlanCancel = async (id: string) => {
    const due = subscriptions.find((s) => s.id === id)?.nextRenewalDate;
    if (!due) return;
    const dayBefore = addDays(due, -1);
    const res = await api.updateSubscription(id, {
      cancellationDate: dayBefore < today ? today : dayBefore,
      cancellationDaysBefore: 0,
    });
    setSubscriptions((prev) => prev.map((s) => (s.id === id ? res.subscription : s)));
  };

  const handleMarkCancelled = async (id: string) => {
    const res = await api.updateSubscription(id, {
      status: "canceled",
      cancellationDate: null,
      canceledAt: today,
      autoRenew: false,
    });
    setSubscriptions((prev) => prev.map((s) => (s.id === id ? res.subscription : s)));
  };

  const handleMarkPaid = async (id: string) => {
    const res = await api.markPaid(id);
    setSubscriptions((prev) => prev.map((s) => (s.id === id ? res.subscription : s)));
    hapticSuccess();
  };

  const handleUpdatePrice = async (sub: Subscription, price: number) => {
    const res = await api.updateSubscription(sub.id, { price });
    setSubscriptions((prev) => prev.map((s) => (s.id === sub.id ? res.subscription : s)));
  };

  const handleSettle = async (due: Due, payer: string | null, alertId: string) => {
    await api.updateDue(due.id, "paid");
    if (payer) await radar.learnPayer(due.memberId, payer);
    await radar.dismiss([alertId]);
    await loadDues();
    hapticSuccess();
  };

  const openNewModal = useCallback(() => {
    hapticLight();
    setEditingSub(null);
    setDraftSub(null);
    setEditNote(null);
    setModalVisible(true);
  }, []);

  const openDraftModal = useCallback((input: SubscriptionInput, note?: string) => {
    hapticLight();
    setEditingSub(null);
    setDraftSub(input);
    setEditNote(note ?? null);
    setModalVisible(true);
  }, []);

  // Swipe left / right anywhere outside horizontal scroll areas or the calendar card to change tabs.
  const tabSwipeRef = useRef({
    activeTab,
    blocked: false,
    switchTab,
  });
  const tabPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        !tabSwipeRef.current.blocked &&
        Math.abs(g.dx) > 28 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 2.0,
      onPanResponderRelease: (_, g) => {
        if (tabSwipeRef.current.blocked || Math.abs(g.dx) < 58) return;
        const idx = TAB_ORDER.indexOf(tabSwipeRef.current.activeTab);
        const nextIdx = g.dx < 0 ? idx + 1 : idx - 1;
        if (nextIdx >= 0 && nextIdx < TAB_ORDER.length) {
          tabSwipeRef.current.switchTab(TAB_ORDER[nextIdx]!);
        }
      },
    }),
  ).current;

  // Android hardware back button: modal -> day popover -> Calendar tab -> OS
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (vaultModal) {
        setVaultModal(null);
        return true;
      }
      if (modalVisible) {
        setModalVisible(false);
        return true;
      }
      if (selectedDate) {
        setSelectedDate(null);
        return true;
      }
      if (activeTab !== "calendar") {
        switchTab("calendar");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [modalVisible, vaultModal, selectedDate, activeTab, switchTab]);

  // Desktop & web keyboard shortcuts (Cmd/Ctrl+N, Cmd/Ctrl+1-4, Cmd/Ctrl+Shift+D, Esc)
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined" || !user || showHome) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === "Escape") {
        if (vaultModal) setVaultModal(null);
        else if (modalVisible) setModalVisible(false);
        else if (selectedDate) setSelectedDate(null);
        return;
      }
      if (!mod) return;
      const k = e.key.toLowerCase();
      if (k === "n") {
        e.preventDefault();
        openNewModal();
      } else if (k === "1") {
        e.preventDefault();
        switchTab("calendar");
      } else if (k === "2") {
        e.preventDefault();
        switchTab("list");
      } else if (k === "3") {
        e.preventDefault();
        switchTab("stats");
      } else if (k === "4") {
        e.preventDefault();
        switchTab("household");
      } else if (k === "5") {
        e.preventDefault();
        switchTab("settings");
      } else if (k === "d" && e.shiftKey) {
        e.preventDefault();
        toggleMode();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [user, showHome, modalVisible, vaultModal, selectedDate, openNewModal, switchTab, toggleMode]);

  // Listen to native Tauri macOS/Windows menu bar events
  useEffect(() => {
    if (!isDesktop || typeof window === "undefined" || !user) return;
    const tauri = (window as any).__TAURI__;
    const listenFn = tauri?.event?.listen;
    if (typeof listenFn !== "function") return;
    let unlisten: (() => void) | undefined;
    listenFn("flipdue:menu", (event: { payload: string }) => {
      switch (event.payload) {
        case "new-sub":
          openNewModal();
          break;
        case "tab-calendar":
          switchTab("calendar");
          break;
        case "tab-list":
          switchTab("list");
          break;
        case "tab-stats":
          switchTab("stats");
          break;
        case "tab-household":
          switchTab("household");
          break;
        case "tab-settings":
          switchTab("settings");
          break;
        case "toggle-theme":
          toggleMode();
          break;
      }
    })
      .then((fn: () => void) => {
        unlisten = fn;
      })
      .catch(() => undefined);
    return () => {
      unlisten?.();
    };
  }, [isDesktop, user, openNewModal, switchTab, toggleMode]);

  const scan = useScan({
    ready: Boolean(user) && !booting,
    subscriptions,
    setSubscriptions,
    currency: user?.baseCurrency ?? "USD",
    today,
    onUpdate: (row) => openUpdate(row),
  });

  tabSwipeRef.current = {
    activeTab,
    blocked: modalVisible || Boolean(vaultModal) || Boolean(selectedDate) || Boolean(scan.suggestions) || Boolean(scan.imported),
    switchTab,
  };

  // The edit screen, filled with what a screenshot showed, for saving or not.
  const openUpdate = ({ tracked, found }: ImportRow) => {
    if (!tracked) return;
    setEditNote("Maybe already added. Anything your screenshot shows differently is filled in; save to update.");
    setDraftSub(null);
    setEditingSub({
      ...tracked,
      ...(found.priceGuessed || !found.confident
        ? null
        : { price: found.amount!, currency: found.currency, billingCycle: found.cycle }),
      ...(found.nextRenewalDate ? { nextRenewalDate: found.nextRenewalDate } : null),
    });
    setModalVisible(true);
  };

  const openEditModal = (sub: Subscription) => {
    setEditNote(null);
    setDraftSub(null);
    // A filtered view carries one person's share as the price, so edit the original.
    setEditingSub(subscriptions.find((s) => s.id === sub.id) ?? sub);
    setModalVisible(true);
  };

  const handleLogout = async () => {
    // What the phone collected belongs to this account.
    await radar.turnOff().catch(() => undefined);
    await clearScheduledDeviceNotifications();
    await api.logout();
    await signOutOfGoogle();
    setUser(null);
    setSubscriptions([]);
    setMembers([]);
    setPersonFilter("all");
    setDues(NO_DUES);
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

  if (user && showHome && !isDesktop) {
    return (
      <>
        <StatusBar style={isDark ? "light" : "dark"} />
        <LoginScreen
          authError={null}
          oauthConfigured={oauthConfigured}
          callbackUrl={callbackUrl}
          today={today}
          onNativeLoginSuccess={loadWorkspace}
          onOpenApp={openApp}
        />
      </>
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
    <MembersContext.Provider value={members}>
    <View style={styles.appRoot}>
      <WallpaperBackdrop />
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style={isDark ? "light" : "dark"} />

      <View style={isDesktop ? styles.desktopShell : styles.flex1}>
        {/* Native macOS / Windows Sidebar (replaces mobile floating dock on desktop) */}
        {isDesktop ? (
          <View style={styles.sidebar}>
            <View
              style={styles.sidebarDragSpacer}
              // @ts-ignore tauri drag region attribute
              dataSet={{ tauriDragRegion: "true" }}
            />
            <View style={styles.sidebarBrand}>
              <FlipdueLogo size={26} />
              <Text style={styles.sidebarBrandText}>Flipdue</Text>
            </View>

            <Pressable
              onPress={openNewModal}
              style={({ pressed }) => [styles.sidebarNewBtn, pressed && { opacity: 0.85 }]}
              accessibilityLabel="New subscription"
            >
              <Plus size={15} color={colors.todayText} strokeWidth={2.4} />
              <Text style={styles.sidebarNewText}>New</Text>
              <Text style={styles.sidebarShortcutOnPrimary}>⌘N</Text>
            </Pressable>

            <View style={styles.sidebarNav}>
              {TABS.map(({ id, Icon, label }, idx) => {
                const active = activeTab === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => switchTab(id)}
                    style={({ pressed }) => [
                      styles.sidebarItem,
                      active && styles.sidebarItemActive,
                      pressed && !active && { opacity: 0.72 },
                    ]}
                  >
                    <Icon
                      size={16}
                      color={active ? colors.text : colors.textSecondary}
                      strokeWidth={active ? 2.2 : 1.9}
                    />
                    <Text style={[styles.sidebarItemText, active && styles.sidebarItemTextActive]}>
                      {label}
                    </Text>
                    <Text style={styles.sidebarShortcut}>⌘{idx + 1}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.sidebarFooter}>
              <Pressable
                onPress={() => {
                  hapticLight();
                  toggleMode();
                }}
                style={({ pressed }) => [styles.sidebarItem, pressed && { opacity: 0.75 }]}
              >
                {isDark ? (
                  <Sun size={16} color={colors.textSecondary} strokeWidth={1.9} />
                ) : (
                  <Moon size={16} color={colors.textSecondary} strokeWidth={1.9} />
                )}
                <Text style={styles.sidebarItemText}>{isDark ? "Light mode" : "Dark mode"}</Text>
                <Text style={styles.sidebarShortcut}>⇧⌘D</Text>
              </Pressable>
              <View style={styles.sidebarAccount}>
                <Text style={styles.sidebarAccountName} numberOfLines={1}>
                  {user.name}
                </Text>
                <Text style={styles.sidebarAccountEmail} numberOfLines={1}>
                  {user.email}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        <View style={styles.flex1}>
          {isDesktop ? (
            <View
              style={styles.desktopContentDragBar}
              // @ts-ignore tauri drag region attribute
              dataSet={{ tauriDragRegion: "true" }}
            />
          ) : null}

          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={[
              styles.scrollContent,
              isWide && styles.scrollContentWide,
              isDesktop && { paddingTop: 6, paddingBottom: 48 },
              isNativeMobile && { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 96 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Clean Minimal Top Bar (hidden on Desktop where the sidebar owns navigation) */}
            {isNativeMobile ? (
              <Animated.Text style={[styles.nativeTitle, { opacity: titleOpacity }]} accessibilityRole="header">
                {TAB_TITLES[activeTab]}
              </Animated.Text>
            ) : null}
            {!isDesktop && !isNativeMobile ? (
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
                {Platform.OS === "web" ? (
                  <Pressable
                    onPress={() => {
                      window.location.hash = "home";
                    }}
                    hitSlop={10}
                    style={[styles.topIconBtn, styles.homeBtn]}
                    accessibilityLabel="Flipdue homepage"
                  >
                    <House size={19} color={colors.iconMuted} strokeWidth={1.8} />
                  </Pressable>
                ) : null}

                <Animated.Text style={[styles.topTitle, { opacity: titleOpacity }]}>
                  {TAB_TITLES[activeTab]}
                </Animated.Text>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 2, marginRight: -10 }}>
                  <Pressable
                    onPress={() => {
                      hapticLight();
                      toggleMode();
                    }}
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
            ) : null}

        <Animated.View
          {...(isDesktop ? {} : tabPan.panHandlers)}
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
              <View style={styles.heroBlock}>
                <RollingAmount
                  value={shownRemaining}
                  currency={baseCurrency}
                  style={[styles.heroAmount, TABULAR_NUMS]}
                />
                <Text style={styles.heroSubtitle}>
                  {activeFilter === "all"
                    ? "Remaining this month"
                    : activeFilter === "you"
                      ? "Your share left this month"
                      : `${members.find((m) => m.id === activeFilter)?.name}'s share left this month`}
                </Text>
                {dues.invites.length > 0 || dues.owed.some((d) => d.status === "claimed") ? (
                  <Pressable onPress={() => switchTab("household")} accessibilityRole="button">
                    <Text style={styles.notice}>Something needs you in Household</Text>
                  </Pressable>
                ) : null}
                <View style={{ marginTop: members.length ? 14 : 0 }}>
                  <PersonPicker value={activeFilter} onChange={setPersonFilter} />
                </View>
              </View>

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
                onEditSubscription={openEditModal}
              />
            </View>

            <Animated.View
              style={[
                isWide ? styles.wideRightCol : styles.singleCol,
                { opacity: summaryFade, transform: [{ translateY: summaryShift }] },
              ]}
            >
              <UpcomingList
                groups={upcomingGroups}
                cancellations={upcomingCancels}
                expiring={expiringSoon}
                onOpenDocument={openDocument}
                onMarkCancelled={handleMarkCancelled}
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
              <SettleCards
                settlements={radar.settlements}
                today={today}
                onConfirm={handleSettle}
                onDismiss={radar.dismiss}
              />
              <RadarCards
                cards={radar.cards}
                today={today}
                onAdd={({ alert, service, ids }) => {
                  // A charge already made repeats next month; an upcoming one is still to come.
                  const date = !alert.date
                    ? addDays(today, 30)
                    : alert.kind === "upcoming_debit"
                      ? alert.date
                      : stepRenewalDate(alert.date, "monthly", 1);
                  const input = service?.category
                    ? subscriptionFor(service as CatalogService, alert.amount, alert.currency, "monthly", date)
                    : {
                        name: service?.name ?? alert.party!,
                        price: alert.amount,
                        currency: alert.currency,
                        billingCycle: "monthly" as const,
                        nextRenewalDate: date,
                      };
                  openDraftModal(input, "From a payment alert. Check the details, then save.");
                  radar.dismiss(ids);
                }}
                onUpdatePrice={handleUpdatePrice}
                onPlanCancel={(sub) => handlePlanCancel(sub.id)}
                onDismiss={radar.dismiss}
              />
              <IdleSection
                idle={unused.idle}
                askForAccess={unused.askForAccess}
                today={today}
                onKeep={unused.keep}
                onCancel={(id) => handlePlanCancel(id).catch(() => undefined)}
                onTurnOn={unused.turnOn}
                onDecline={unused.decline}
              />
            </Animated.View>
          </View>
        ) : null}

        {activeTab === "list" ? (
          <View style={styles.innerPage}>
            <View style={{ marginBottom: 16 }}>
              <Choices
                options={[
                  { value: "payments", label: "Payments" },
                  { value: "documents", label: "Documents" },
                ]}
                value={listSegment}
                onChange={(next) => setListSegment(next as "payments" | "documents")}
              />
            </View>
            <View style={{ marginBottom: members.length ? 16 : 0 }}>
              <PersonPicker value={activeFilter} onChange={setPersonFilter} />
            </View>
            {listSegment === "documents" ? (
              <VaultView
                items={vault.items.filter((i) => activeFilter === "all" || (i.memberId ?? "you") === activeFilter)}
                failed={vault.failed}
                today={today}
                onEdit={openDocument}
                onAdd={() => openDocument(null)}
                onRetry={() => vault.reload()}
              />
            ) : (
              <>
                {canScan ? (
                  <View style={{ alignItems: "flex-start", marginBottom: 12 }}>
                    <PillButton label="Scan my phone again" onPress={() => scan.scanAgain().catch(() => undefined)} />
                  </View>
                ) : null}
                <SubscriptionsListView
                  subscriptions={shown}
                  today={today}
                  onEdit={openEditModal}
                  onAddNew={openNewModal}
                />
              </>
            )}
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

        {activeTab === "household" ? (
          <View style={styles.innerPage}>
            <SettleCards
              settlements={radar.settlements}
              today={today}
              onConfirm={handleSettle}
              onDismiss={radar.dismiss}
            />
            <HouseholdView
              subscriptions={subscriptions}
              currency={baseCurrency}
              rates={rates}
              emailAvailable={emailAvailable}
              onChanged={loadWorkspace}
              dues={dues}
              upiId={user.upiId}
              onDuesChanged={loadDues}
              onSaveUpi={async (upiId) => setUser((await api.updateSettings({ upiId })).user)}
              onEditSubscription={openEditModal}
            />
          </View>
        ) : null}

        {activeTab === "settings" ? (
          <View style={styles.innerPage}>
            <SettingsView
              radar={radar}
              user={user}
              subscriptions={subscriptions}
              today={today}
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
        </View>
      </View>

      {/* Native bottom navigation bar (iOS / Android) */}
      {isNativeMobile ? (
        <View>
          {activeTab === "calendar" || activeTab === "list" ? (
            <Pressable
              onPress={openNewModal}
              android_ripple={{ color: "rgba(128,128,128,0.35)", foreground: true }}
              style={[styles.nativeFab, shadows.dock]}
              accessibilityRole="button"
              accessibilityLabel="Add subscription"
            >
              <Plus size={26} color={colors.todayText} strokeWidth={2.4} />
            </Pressable>
          ) : null}
          <View style={styles.mobileTabBar}>
            {TABS.map(({ id, Icon, label }) => {
              const active = activeTab === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => switchTab(id)}
                  android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: true, radius: 40 }}
                  style={styles.mobileTabItem}
                  accessibilityRole="tab"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: active }}
                >
                  <View style={[styles.mobileTabPill, active && { backgroundColor: colors.pillBg }]}>
                    <Icon size={22} color={active ? colors.text : colors.textSecondary} strokeWidth={active ? 2.3 : 1.8} />
                  </View>
                  <Text
                    style={[styles.mobileTabLabel, active && { color: colors.text, fontWeight: "700" }]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Web floating pill navigation dock with smoothly sliding marker */}
      {!isDesktop && !isNativeMobile ? (
        <View style={styles.dockContainer} pointerEvents="box-none">
          <View style={[styles.dock, shadows.dock]}>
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
      ) : null}

      {scan.suggestions && !modalVisible ? (
        <SuggestionsSheet
          services={scan.suggestions}
          today={today}
          defaultCurrency={baseCurrency}
          onAdd={scan.addAll}
          onEditDraft={(input) => {
            openDraftModal(input, "Customize every detail, then add it to your calendar.");
          }}
          onClose={scan.closeSuggestions}
        />
      ) : null}
      {scan.imported && !modalVisible ? (
        <ImportSheet
          state={scan.imported}
          today={today}
          onAdd={(row) => scan.addRow(row).catch(() => undefined)}
          onUndo={(row) => scan.undoRow(row).catch(() => undefined)}
          onEdit={(id) => {
            const sub = subscriptions.find((s) => s.id === id);
            if (!sub) return;
            openEditModal(sub);
          }}
          onEditDraft={(row) => {
            openDraftModal(
              subscriptionFor(
                row.service,
                row.found.amount ?? 0,
                row.found.currency,
                row.found.cycle,
                row.found.nextRenewalDate ?? addDays(today, 30),
              ),
              "Edit any detail from the screenshot before saving.",
            );
          }}
          onUpdate={openUpdate}
          onClose={scan.closeImport}
        />
      ) : null}

      {vaultModal ? (
        <VaultModal
          editing={vaultModal.item}
          today={today}
          onClose={() => setVaultModal(null)}
          onSave={vault.save}
          onRenew={vault.renew}
          onDelete={vault.remove}
        />
      ) : null}

      <SubscriptionModal
        visible={modalVisible}
        editing={editingSub}
        draft={draftSub}
        note={editNote}
        defaultCurrency={baseCurrency}
        rates={rates}
        today={today}
        onClose={() => setModalVisible(false)}
        onSave={handleSaveSub}
        onDelete={handleDeleteSub}
        onMarkPaid={handleMarkPaid}
        dues={dues.owed}
        onDuesChanged={loadDues}
      />
      </SafeAreaView>
    </View>
    </MembersContext.Provider>
  );
}

const createStyles = (COLORS: ThemeColors, isDark: boolean, glassActive: boolean) =>
  StyleSheet.create({
  appRoot: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
    zIndex: 1,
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
  homeBtn: { position: "absolute", left: 30 },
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
  notice: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.text,
    textDecorationLine: "underline",
    marginVertical: 6,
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
    backgroundColor: COLORS.dockBg,
    borderRadius: 999,
    padding: 5,
    gap: DOCK_GAP,
    borderWidth: 1,
    borderColor: COLORS.dockBorder,
    ...(Platform.OS === "web" && glassActive
      ? ({ backdropFilter: "blur(20px) saturate(140%)", WebkitBackdropFilter: "blur(20px) saturate(140%)" } as any)
      : null),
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
  flex1: {
    flex: 1,
  },
  desktopShell: {
    flex: 1,
    flexDirection: "row",
  },
  sidebar: {
    width: 228,
    backgroundColor: COLORS.bgSubtle,
    borderRightWidth: 1,
    borderRightColor: glassActive ? COLORS.dockBorder : COLORS.border,
    paddingHorizontal: 14,
    paddingBottom: 16,
    justifyContent: "flex-start",
    ...(Platform.OS === "web" && glassActive
      ? ({ backdropFilter: "blur(22px) saturate(140%)", WebkitBackdropFilter: "blur(22px) saturate(140%)" } as any)
      : null),
  },
  sidebarDragSpacer: {
    height: 44,
    width: "100%",
  },
  desktopContentDragBar: {
    height: 28,
    width: "100%",
  },
  sidebarBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 8,
    marginBottom: 18,
  },
  sidebarBrandMark: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: COLORS.todayBg,
    alignItems: "center",
    justifyContent: "center",
  },
  sidebarBrandText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  sidebarNewBtn: {
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.todayBg,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 7,
    marginBottom: 18,
  },
  sidebarNewText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.todayText,
  },
  sidebarShortcutOnPrimary: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.todayText,
    opacity: 0.65,
  },
  sidebarNav: {
    gap: 3,
    flex: 1,
  },
  sidebarItem: {
    height: 36,
    borderRadius: 9,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    gap: 10,
  },
  sidebarItemActive: {
    backgroundColor: COLORS.pillBg,
  },
  sidebarItemText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  sidebarItemTextActive: {
    color: COLORS.text,
    fontWeight: "600",
  },
  sidebarShortcut: {
    fontSize: 11,
    fontWeight: "500",
    color: COLORS.textMuted,
  },
  sidebarFooter: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
    gap: 8,
  },
  sidebarAccount: {
    paddingHorizontal: 10,
    paddingTop: 4,
  },
  sidebarAccountName: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.text,
  },
  sidebarAccountEmail: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  nativeTitle: {
    width: "100%",
    maxWidth: 480,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.6,
    color: COLORS.text,
    marginBottom: 20,
  },
  mobileTabBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: glassActive ? COLORS.dockBg : COLORS.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: glassActive ? COLORS.dockBorder : COLORS.border,
    paddingTop: 10,
    paddingBottom: 10,
    paddingHorizontal: 4,
  },
  mobileTabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  mobileTabPill: {
    width: 58,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  mobileTabLabel: {
    fontSize: 11.5,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  nativeFab: {
    position: "absolute",
    right: 20,
    top: -72,
    width: 56,
    height: 56,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: COLORS.todayBg,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 60,
  },
});
