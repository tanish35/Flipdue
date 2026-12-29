import React, { useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { ArrowLeft, ChevronRight, Pause, Play, X } from "lucide-react-native";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PAYMENT_METHODS,
  PRICING_REGIONS,
  SERVICE_PRESETS,
  SUPPORTED_CURRENCIES,
  addDays,
  convertCurrency,
  currencySymbol,
  currencyToDefaultRegion,
  faviconUrl,
  formatCyclePriceSuffix,
  formatMoney,
  formatRelativeDay,
  isValidDateString,
  logoMatches,
  resolvePlanPrice,
  stepRenewalDate,
  type BillingCycle,
  type CatalogPlan,
  type CatalogService,
  type Due,
  type ExchangeRatesPayload,
  type LogoMatch,
  type Subscription,
  type SubscriptionInput,
  type SubscriptionStatus,
} from "@cadence/shared";
import { api } from "../lib/api";
import {
  MembersContext,
  SplitEditor,
  draftFromShares,
  draftSummary,
  sharesFromDraft,
  splitTotal,
  type SplitDraft,
} from "./household";
import { useTheme } from "../lib/themeContext";
import { TABULAR_NUMS, type ThemeColors } from "../theme";
import { BrandIcon } from "./BrandIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CancelReminder } from "./CancelReminder";
import { DatePicker } from "./DatePicker";
import { SharingPanel } from "./SharingPanel";
import { Choices, ConfirmText, Field, NO_OUTLINE, PrimaryButton, Row, Stepper, Toggle } from "./ui";

const CYCLES: Array<{ value: BillingCycle; label: string }> = [
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "2 weeks" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "semiannual", label: "6 months" },
  { value: "yearly", label: "Yearly" },
  { value: "custom", label: "Custom" },
];

const STATUSES: Array<{ value: SubscriptionStatus; label: string }> = [
  { value: "active", label: "Active" },
  { value: "trial", label: "Trial" },
  { value: "paused", label: "Paused" },
  { value: "canceled", label: "Canceled" },
];

type OpenRow = "service" | "cycle" | "date" | "cancel" | "status" | "category" | "payment" | "who" | "more" | null;

const options = (values: readonly string[], current: string) =>
  (values.includes(current) || !current ? values : [current, ...values]).map((value) => ({ value, label: value }));

interface SubscriptionModalProps {
  visible: boolean;
  editing: Subscription | null;
  /** Prefills a brand-new subscription without treating it as an existing record. */
  draft?: SubscriptionInput | null;
  /** Why the form was opened, when that is not obvious. */
  note?: string | null;
  defaultCurrency: string;
  rates?: ExchangeRatesPayload | null;
  today: string;
  onClose: () => void;
  onSave: (input: SubscriptionInput, editingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMarkPaid: (id: string) => Promise<void>;
  /** What members owe you, and a way to reload it. */
  dues: Due[];
  onDuesChanged: () => Promise<void>;
}

let cachedCatalogServices: CatalogService[] | null = null;

export function SubscriptionModal({
  visible,
  editing,
  draft = null,
  note = null,
  defaultCurrency,
  rates = null,
  today,
  onClose,
  onSave,
  onDelete,
  onMarkPaid,
  dues,
  onDuesChanged,
}: SubscriptionModalProps) {
  const { colors, isDark } = useTheme();
  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const [name, setName] = useState("");
  const [iconKey, setIconKey] = useState("generic");
  const [iconBg, setIconBg] = useState("#27272A");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [intervalDays, setIntervalDays] = useState("30");
  const [nextRenewalDate, setNextRenewalDate] = useState(today);
  const [status, setStatus] = useState<SubscriptionStatus>("active");
  const [pausedAt, setPausedAt] = useState<string | null>(null);
  const [resumeDate, setResumeDate] = useState<string | null>(null);
  const [canceledAt, setCanceledAt] = useState<string | null>(null);
  const [showPausePicker, setShowPausePicker] = useState(false);
  const [category, setCategory] = useState("Entertainment");
  const [paymentMethod, setPaymentMethod] = useState("Credit Card");
  const [reminderDaysBefore, setReminderDaysBefore] = useState("2");
  const [cancellationDate, setCancellationDate] = useState<string | null>(null);
  const [cancellationDaysBefore, setCancellationDaysBefore] = useState("0");
  const [autoRenew, setAutoRenew] = useState(true);
  const [tagsText, setTagsText] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const members = React.useContext(MembersContext);
  const [split, setSplit] = useState<SplitDraft>(() => draftFromShares([]));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<OpenRow>(null);
  const [serviceQuery, setServiceQuery] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const [webMatches, setWebMatches] = useState<LogoMatch[]>([]);
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<CatalogService[]>(cachedCatalogServices ?? []);
  const [selectedService, setSelectedService] = useState<CatalogService | null>(null);
  const [pricingRegion, setPricingRegion] = useState<string>(() => currencyToDefaultRegion(defaultCurrency));
  const [appliedPlanNote, setAppliedPlanNote] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const docked = width < 600;
  const insets = useSafeAreaInsets();
  // Shared subscriptions show who owes what: beside the window if it fits, else as a tab.
  const shared = Boolean(editing?.shares.some((s) => s.memberId !== null));
  const beside = shared && width >= 820;
  const [tab, setTab] = useState<"details" | "sharing">("details");
  const sharingTab = shared && !beside && tab === "sharing";
  const sharing = editing && shared ? (
    <SharingPanel subscription={editing} dues={dues} today={today} onChanged={onDuesChanged} />
  ) : null;

  useEffect(() => {
    if (!visible) return;
    setTab("details");
    onDuesChanged().catch(() => undefined);
  }, [visible, editing, onDuesChanged]);

  // Load the D1 subscription catalog once per session for prefilled tiers & regional prices.
  useEffect(() => {
    if (!visible || cachedCatalogServices) return;
    let cancelled = false;
    api
      .getCatalog({ currency: defaultCurrency })
      .then((res) => {
        cachedCatalogServices = res.services;
        if (!cancelled) setCatalog(res.services);
      })
      .catch(() => {
        // Offline fallback: built-in presets remain available.
      });
    return () => {
      cancelled = true;
    };
  }, [visible, defaultCurrency]);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setServiceQuery("");
    setBrowsing(false);
    setSelectedService(null);
    setAppliedPlanNote(null);
    setPricingRegion(currencyToDefaultRegion(defaultCurrency));
    setIconUrl(editing?.iconUrl ?? null);
    setSplit(draftFromShares(editing?.shares ?? draft?.shares ?? []));
    setOpen(editing || draft ? null : "service");
    setShowPausePicker(false);
    if (editing) {
      setName(editing.name);
      setIconKey(editing.iconKey);
      setIconBg(editing.iconBg);
      setPrice(String(editing.price));
      setCurrency(editing.currency);
      setBillingCycle(editing.billingCycle);
      setIntervalDays(String(editing.intervalDays ?? 30));
      setNextRenewalDate(editing.nextRenewalDate);
      setStatus(editing.status);
      setPausedAt(editing.pausedAt ?? null);
      setResumeDate(editing.resumeDate ?? null);
      setCanceledAt(editing.canceledAt ?? null);
      setCategory(editing.category);
      setPaymentMethod(editing.paymentMethod);
      setReminderDaysBefore(String(editing.reminderDaysBefore));
      setCancellationDate(editing.cancellationDate ?? null);
      setCancellationDaysBefore(String(editing.cancellationDaysBefore ?? 0));
      setAutoRenew(editing.autoRenew);
      setTagsText(editing.tags.join(", "));
      setUrl(editing.url ?? "");
      setNotes(editing.notes);
    } else if (draft) {
      setName(draft.name);
      setIconKey(draft.iconKey ?? "generic");
      setIconBg(draft.iconBg ?? "#27272A");
      setIconUrl(draft.iconUrl ?? null);
      setPrice(draft.price > 0 ? String(draft.price) : "");
      setCurrency(draft.currency || defaultCurrency);
      setBillingCycle(draft.billingCycle || "monthly");
      setIntervalDays(String(draft.intervalDays ?? 30));
      setNextRenewalDate(draft.nextRenewalDate || addDays(today, 1));
      setStatus(draft.status ?? "active");
      setPausedAt(draft.pausedAt ?? null);
      setResumeDate(draft.resumeDate ?? null);
      setCanceledAt(draft.canceledAt ?? null);
      setCategory(draft.category ?? "Entertainment");
      setPaymentMethod(draft.paymentMethod ?? "Credit Card");
      setReminderDaysBefore(String(draft.reminderDaysBefore ?? 2));
      setCancellationDate(draft.cancellationDate ?? null);
      setCancellationDaysBefore(String(draft.cancellationDaysBefore ?? 0));
      setAutoRenew(draft.autoRenew ?? true);
      setTagsText((draft.tags ?? []).join(", "));
      setUrl(draft.url ?? "");
      setNotes(draft.notes ?? "");
    } else {
      setName("");
      setIconKey("generic");
      setIconBg("#27272A");
      setPrice("");
      setCurrency(defaultCurrency);
      setBillingCycle("monthly");
      setIntervalDays("30");
      setNextRenewalDate(addDays(today, 1));
      setStatus("active");
      setPausedAt(null);
      setResumeDate(null);
      setCanceledAt(null);
      setCategory("Entertainment");
      setPaymentMethod("Credit Card");
      setReminderDaysBefore("2");
      setCancellationDate(null);
      setCancellationDaysBefore("0");
      setAutoRenew(true);
      setTagsText("");
      setUrl("");
      setNotes("");
    }
  }, [visible, editing, draft, defaultCurrency, today]);

  // Search the web for services that are not built in.
  useEffect(() => {
    const query = serviceQuery.trim();
    setWebMatches([]);
    if (query.length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      let results: unknown = [];
      try {
        const res = await fetch(`https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(query)}`, {
          signal: abort.signal,
        });
        if (res.ok) results = await res.json();
      } catch {
        // Offline or the search is down: a typed web address still works.
      }
      if (!abort.signal.aborted) setWebMatches(logoMatches(results, query));
    }, 300);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [serviceQuery]);

  const applyWebMatch = (match: LogoMatch) => {
    setIconKey("custom");
    setIconBg("#FFFFFF");
    setIconUrl(faviconUrl(match.domain));
    setSelectedService(null);
    setAppliedPlanNote(null);
    if (!editing || !name.trim()) setName(match.name);
    setOpen(null);
  };

  const selectCatalogService = (service: CatalogService) => {
    setIconKey(service.iconKey);
    setIconBg(service.iconBg);
    setIconUrl(service.iconKey === "custom" ? service.logoUrl : null);
    if (!editing || !name.trim()) {
      setName(service.name);
      setCategory(service.category);
      setUrl(service.websiteUrl);
    }
    if (service.plans.length > 0) {
      setSelectedService(service);
    } else {
      setSelectedService(null);
      setOpen(null);
    }
  };

  const applyCatalogPlan = (service: CatalogService, plan: CatalogPlan) => {
    const regionObj = PRICING_REGIONS.find((r) => r.code === pricingRegion);
    const targetCurrency = regionObj?.currency ?? defaultCurrency;
    const resolved = resolvePlanPrice(plan.prices, pricingRegion, targetCurrency);

    setIconKey(service.iconKey);
    setIconBg(service.iconBg);
    setIconUrl(service.iconKey === "custom" ? service.logoUrl : null);
    setName(`${service.name} ${plan.name}`.trim());
    setCategory(service.category);
    setBillingCycle(plan.billingCycle);
    if (plan.billingCycle === "custom" && plan.intervalDays) {
      setIntervalDays(String(plan.intervalDays));
    }
    setUrl(service.websiteUrl);

    if (resolved) {
      if (resolved.isRegionalMatch) {
        setCurrency(resolved.currency);
        setPrice(resolved.amount.toFixed(resolved.currency === "JPY" || resolved.currency === "KRW" ? 0 : 2));
        setAppliedPlanNote(
          `${resolved.regionCode} price${resolved.priceNote ? ` · ${resolved.priceNote}` : ""}`,
        );
      } else {
        const converted = convertCurrency(resolved.amount, resolved.currency, defaultCurrency, rates);
        setCurrency(defaultCurrency);
        setPrice(converted.toFixed(defaultCurrency === "JPY" || defaultCurrency === "KRW" ? 0 : 2));
        setAppliedPlanNote(
          `Converted from ${formatMoney(resolved.amount, resolved.currency)}${resolved.priceNote ? ` · ${resolved.priceNote}` : ""}`,
        );
      }
    }
    setSelectedService(null);
    setOpen(null);
  };

  const applyPreset = (key: string) => {
    const p = SERVICE_PRESETS.find((x) => x.key === key);
    if (!p) return;
    setIconKey(p.key);
    setIconBg(p.bg);
    setIconUrl(null);
    setSelectedService(null);
    setAppliedPlanNote(null);
    if (!editing || !name.trim()) {
      setName(p.key === "generic" ? "" : p.name);
      setCategory(p.category);
      if (p.key !== "generic") setPrice(p.defaultPrice.toFixed(2));
      setBillingCycle(p.cycle);
    }
    setOpen(null);
  };

  const trial = status === "trial";
  // The reminder a trial gets by default: the day before it ends, mentioned a day ahead.
  const dayBefore = (date: string) => (addDays(date, -1) < today ? today : addDays(date, -1));

  const setTrialEnd = (end: string) => {
    if (cancellationDate === null || cancellationDate === dayBefore(nextRenewalDate)) {
      setCancellationDate(dayBefore(end));
      setCancellationDaysBefore("1");
    }
    setNextRenewalDate(end);
  };

  const toggleTrial = (on: boolean) => {
    if (on) {
      setStatus("trial");
      const end = nextRenewalDate > addDays(today, 1) ? nextRenewalDate : addDays(today, 7);
      setTrialEnd(end);
    } else {
      setStatus("active");
      if (cancellationDate === dayBefore(nextRenewalDate)) setCancellationDate(null);
    }
  };

  const trialLengths = [
    { value: addDays(today, 7), label: "7 days" },
    { value: addDays(today, 14), label: "14 days" },
    { value: stepRenewalDate(today, "monthly", 1), label: "1 month" },
    { value: stepRenewalDate(today, "monthly", 3), label: "3 months" },
  ];

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give the subscription a name.");
      return;
    }
    const numPrice = Number(price.replace(",", "."));
    if (!price.trim() || !Number.isFinite(numPrice) || numPrice < 0) {
      setError("Enter the price as a number, like 12.99.");
      return;
    }
    if (!isValidDateString(nextRenewalDate.trim())) {
      setError("Use YYYY-MM-DD format for the renewal date.");
      return;
    }

    if (split.custom && splitTotal(split) !== 100) {
      setOpen("who");
      setError("The split must add up to 100%.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          name: trimmed,
          iconKey,
          iconBg,
          iconUrl,
          price: numPrice,
          currency,
          billingCycle,
          intervalDays: billingCycle === "custom" ? Math.max(1, Number(intervalDays) || 30) : null,
          nextRenewalDate: nextRenewalDate.trim(),
          status,
          pausedAt: status === "paused" ? pausedAt ?? today : null,
          resumeDate: status === "paused" ? resumeDate : null,
          canceledAt: status === "canceled" ? canceledAt ?? today : null,
          category,
          paymentMethod,
          shares: sharesFromDraft(split),
          reminderDaysBefore: Math.max(0, Number(reminderDaysBefore) || 0),
          cancellationDate: cancellationDate && isValidDateString(cancellationDate) ? cancellationDate : null,
          cancellationDaysBefore: Math.max(0, Math.min(30, Number(cancellationDaysBefore) || 0)),
          autoRenew,
          tags: tagsText
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          url: url.trim() || null,
          notes,
        },
        editing?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save subscription.");
    } finally {
      setSaving(false);
    }
  };

  const quickPause = (nextResumeDate: string | null) => {
    if (!editing) return;
    run(() =>
      onSave(
        {
          name: name.trim() || editing.name,
          iconKey,
          iconBg,
          iconUrl,
          price: Number(price.replace(",", ".")) || editing.price,
          currency,
          billingCycle,
          intervalDays: billingCycle === "custom" ? Math.max(1, Number(intervalDays) || 30) : null,
          nextRenewalDate: isValidDateString(nextRenewalDate.trim()) ? nextRenewalDate.trim() : editing.nextRenewalDate,
          status: "paused",
          pausedAt: today,
          resumeDate: nextResumeDate,
          canceledAt: null,
          category,
          paymentMethod,
          shares: sharesFromDraft(split),
          reminderDaysBefore: Math.max(0, Number(reminderDaysBefore) || 0),
          cancellationDate: null,
          cancellationDaysBefore: Math.max(0, Math.min(30, Number(cancellationDaysBefore) || 0)),
          autoRenew,
          tags: tagsText.split(",").map((t) => t.trim()).filter(Boolean),
          url: url.trim() || null,
          notes,
        },
        editing.id,
      ),
    );
  };

  const quickCancelKeepHistory = () => {
    if (!editing) return;
    run(() =>
      onSave(
        {
          name: name.trim() || editing.name,
          iconKey,
          iconBg,
          iconUrl,
          price: Number(price.replace(",", ".")) || editing.price,
          currency,
          billingCycle,
          intervalDays: billingCycle === "custom" ? Math.max(1, Number(intervalDays) || 30) : null,
          nextRenewalDate: isValidDateString(nextRenewalDate.trim()) ? nextRenewalDate.trim() : editing.nextRenewalDate,
          status: "canceled",
          pausedAt: null,
          resumeDate: null,
          canceledAt: today,
          category,
          paymentMethod,
          shares: sharesFromDraft(split),
          reminderDaysBefore: Math.max(0, Number(reminderDaysBefore) || 0),
          cancellationDate: null,
          cancellationDaysBefore: Math.max(0, Math.min(30, Number(cancellationDaysBefore) || 0)),
          autoRenew: false,
          tags: tagsText.split(",").map((t) => t.trim()).filter(Boolean),
          url: url.trim() || null,
          notes,
        },
        editing.id,
      ),
    );
  };

  const quickResume = () => {
    if (!editing) return;
    const baseDate = isValidDateString(nextRenewalDate.trim()) ? nextRenewalDate.trim() : editing.nextRenewalDate;
    const resumedDate = baseDate < today ? stepRenewalDate(baseDate, billingCycle, 1, Number(intervalDays) || 30) : baseDate;
    run(() =>
      onSave(
        {
          name: name.trim() || editing.name,
          iconKey,
          iconBg,
          iconUrl,
          price: Number(price.replace(",", ".")) || editing.price,
          currency,
          billingCycle,
          intervalDays: billingCycle === "custom" ? Math.max(1, Number(intervalDays) || 30) : null,
          nextRenewalDate: resumedDate < today ? today : resumedDate,
          status: "active",
          pausedAt: null,
          resumeDate: null,
          canceledAt: null,
          category,
          paymentMethod,
          shares: sharesFromDraft(split),
          reminderDaysBefore: Math.max(0, Number(reminderDaysBefore) || 0),
          cancellationDate: null,
          cancellationDaysBefore: Math.max(0, Math.min(30, Number(cancellationDaysBefore) || 0)),
          autoRenew: true,
          tags: tagsText.split(",").map((t) => t.trim()).filter(Boolean),
          url: url.trim() || null,
          notes,
        },
        editing.id,
      ),
    );
  };

  const run = async (action: () => Promise<void>) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not go through. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const q = serviceQuery.trim().toLowerCase();
  const matchingCatalog = catalog.filter(
    (s) =>
      !q ||
      [s.name, s.slug, s.category, s.description, ...s.aliases].some((v) =>
        v.toLowerCase().includes(q),
      ),
  );
  const catalogIconKeys = new Set(matchingCatalog.map((s) => s.iconKey).filter((k) => k !== "custom"));
  const catalogNames = new Set(matchingCatalog.map((s) => s.name.toLowerCase()));
  const matching = SERVICE_PRESETS.filter(
    (p) =>
      (p.key === "generic" || (!catalogIconKeys.has(p.key) && !catalogNames.has(p.name.toLowerCase()))) &&
      [p.name, p.key, p.category].some((v) => v.toLowerCase().includes(q)),
  );
  // Nothing built in matches: keep "Other" on offer alongside the web results.
  const shownPresets =
    matchingCatalog.length === 0 && matching.length === 0
      ? SERVICE_PRESETS.filter((p) => p.key === "generic")
      : matching;
  const shownCatalog = q ? matchingCatalog : matchingCatalog.slice(0, browsing ? 24 : 12);

  const toggle = (row: OpenRow) => setOpen((prev) => (prev === row ? null : row));
  const remind = Math.max(0, Number(reminderDaysBefore) || 0);
  const cancelRemind = Math.max(0, Math.min(30, Number(cancellationDaysBefore) || 0));
  const cycleLabel =
    billingCycle === "custom"
      ? `Every ${intervalDays || 30} days`
      : CYCLES.find((c) => c.value === billingCycle)!.label;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={docked ? "slide" : "fade"}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.backdrop,
          docked && styles.backdropDocked,
          docked && { paddingTop: insets.top + 24, paddingBottom: insets.bottom },
          beside && styles.backdropBeside,
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, docked && styles.sheetDocked]}>
          {shared && !beside ? (
            <View style={styles.tabs}>
              <Choices
                options={[
                  { value: "details", label: "Details" },
                  { value: "sharing", label: "Sharing" },
                ]}
                value={tab}
                onChange={(next) => setTab(next as "details" | "sharing")}
              />
            </View>
          ) : null}
          {sharingTab ? <ScrollView contentContainerStyle={styles.sharingContent}>{sharing}</ScrollView> : null}
          <ScrollView
            style={sharingTab && { display: "none" }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {note ? <Text style={styles.note}>{note}</Text> : null}
            <View style={styles.hero}>
              <Pressable
                onPress={() => toggle("service")}
                accessibilityRole="button"
                accessibilityLabel="Choose a service"
                aria-expanded={open === "service"}
              >
                <BrandIcon
                  iconKey={iconKey}
                  name={name || "+"}
                  bg={iconBg}
                  iconUrl={iconUrl}
                  size={64}
                  withShadow
                />
              </Pressable>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Name"
                placeholderTextColor="#B9B9BC"
                accessibilityLabel="Name"
                style={[styles.name, NO_OUTLINE]}
              />
              <View style={styles.amountRow}>
                <Text style={[styles.symbol, !price && { color: colors.textFaint }]}>{currencySymbol(currency)}</Text>
                <TextInput
                  value={price}
                  onChangeText={setPrice}
                  placeholder="0.00"
                  placeholderTextColor={colors.textFaint}
                  keyboardType="decimal-pad"
                  accessibilityLabel="Price"
                  style={[
                    styles.amount,
                    TABULAR_NUMS,
                    NO_OUTLINE,
                    { width: Math.max(56, (price || "0.00").length * 25.5 - ((price || "0.00").match(/[.,]/g)?.length ?? 0) * 12 + 6) },
                  ]}
                />
              </View>
              {appliedPlanNote ? (
                <Text style={styles.planNote} numberOfLines={1}>
                  {appliedPlanNote}
                </Text>
              ) : null}
            </View>

            {editing && (editing.status === "paused" || editing.status === "canceled") ? (
              <View style={styles.statusBanner}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.statusBannerTitle}>
                    {editing.status === "paused" ? "Paused" : "Canceled"}
                  </Text>
                  <Text style={styles.statusBannerSub}>
                    {editing.status === "paused"
                      ? editing.resumeDate
                        ? `Paused since ${editing.pausedAt ? formatRelativeDay(editing.pausedAt, today) : "earlier"} · resumes ${formatRelativeDay(editing.resumeDate, today)}`
                        : `Past renewals stay visible. Future charges are paused.`
                      : `Canceled ${editing.canceledAt ? formatRelativeDay(editing.canceledAt, today) : "earlier"} · past renewals kept, future stopped.`}
                  </Text>
                </View>
                <Pressable
                  onPress={quickResume}
                  disabled={saving}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.resumeBtn, pressed && { opacity: 0.7 }]}
                >
                  <Play size={13} color={colors.todayText} strokeWidth={2.4} />
                  <Text style={styles.resumeBtnText}>
                    {editing.status === "paused" ? "Resume" : "Reactivate"}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {editing && (editing.status === "active" || editing.status === "trial") ? (
              <View style={styles.lifecycleWrap}>
                <View style={styles.lifecycleRow}>
                  <Pressable
                    onPress={() => setShowPausePicker((p) => !p)}
                    disabled={saving}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.lifecycleBtn,
                      showPausePicker && styles.lifecycleBtnActive,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Pause size={14} color={colors.text} strokeWidth={2.2} />
                    <Text style={styles.lifecycleBtnText}>Pause</Text>
                  </Pressable>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <ConfirmText
                      label="Cancel (keep history)"
                      confirmLabel="Tap to stop future renewals"
                      onConfirm={quickCancelKeepHistory}
                      neutral
                    />
                  </View>
                </View>
                {showPausePicker ? (
                  <View style={styles.pausePicker}>
                    <Text style={styles.pausePickerTitle}>Pause until when? Past renewals stay in your calendar.</Text>
                    <View style={styles.pauseChoices}>
                      {[
                        { label: "Until I resume", date: null },
                        { label: "1 month", date: stepRenewalDate(today, "monthly", 1) },
                        { label: "2 months", date: stepRenewalDate(today, "monthly", 2) },
                        { label: "3 months", date: stepRenewalDate(today, "monthly", 3) },
                      ].map((opt) => (
                        <Pressable
                          key={opt.label}
                          onPress={() => quickPause(opt.date)}
                          style={({ pressed }) => [styles.pauseChoice, pressed && { opacity: 0.7 }]}
                        >
                          <Text style={styles.pauseChoiceText}>{opt.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {open === "service" ? (
              <View style={styles.servicePickerWrap}>
                {selectedService ? (
                  <View style={styles.tierPicker}>
                    <View style={styles.tierHeader}>
                      <Pressable
                        onPress={() => setSelectedService(null)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Back to services"
                        style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}
                      >
                        <ArrowLeft size={16} color={colors.text} strokeWidth={2.2} />
                      </Pressable>
                      <BrandIcon
                        iconKey={selectedService.iconKey}
                        name={selectedService.name}
                        bg={selectedService.iconBg}
                        iconUrl={selectedService.iconKey === "custom" ? selectedService.logoUrl : null}
                        size={30}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.tierTitle} numberOfLines={1}>
                          {selectedService.name}
                        </Text>
                        <Text style={styles.tierSubtitle} numberOfLines={1}>
                          Pick a plan to prefill price
                        </Text>
                      </View>
                    </View>

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.regionRow}
                    >
                      {PRICING_REGIONS.map((reg) => {
                        const active = pricingRegion === reg.code;
                        return (
                          <Pressable
                            key={reg.code}
                            onPress={() => setPricingRegion(reg.code)}
                            style={[styles.regionPill, active && styles.regionPillActive]}
                          >
                            <Text style={[styles.regionPillText, active && styles.regionPillTextActive]}>
                              {reg.code} · {reg.currency}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>

                    <View style={styles.tierList}>
                      {selectedService.plans.map((plan) => {
                        const targetCurrency =
                          PRICING_REGIONS.find((r) => r.code === pricingRegion)?.currency ?? defaultCurrency;
                        const resolved = resolvePlanPrice(plan.prices, pricingRegion, targetCurrency);
                        const suffix = formatCyclePriceSuffix(plan.billingCycle, plan.intervalDays);
                        const displayPrice = resolved
                          ? resolved.isRegionalMatch
                            ? `${formatMoney(resolved.amount, resolved.currency)}${suffix}`
                            : `≈ ${formatMoney(
                                convertCurrency(resolved.amount, resolved.currency, defaultCurrency, rates),
                                defaultCurrency,
                              )}${suffix}`
                          : "Custom";
                        const subPriceHint = resolved
                          ? resolved.isRegionalMatch
                            ? resolved.priceNote || `${resolved.regionCode} official`
                            : `from ${formatMoney(resolved.amount, resolved.currency)}`
                          : "";
                        return (
                          <Pressable
                            key={plan.id}
                            onPress={() => applyCatalogPlan(selectedService, plan)}
                            accessibilityRole="button"
                            style={({ pressed }) => [styles.tierRow, pressed && { opacity: 0.7 }]}
                          >
                            <View style={{ flex: 1, gap: 2 }}>
                              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                <Text style={styles.tierName}>{plan.name}</Text>
                                {plan.isPopular ? (
                                  <View style={styles.popularBadge}>
                                    <Text style={styles.popularBadgeText}>Popular</Text>
                                  </View>
                                ) : null}
                              </View>
                              {plan.featuresShort ? (
                                <Text style={styles.tierFeatures} numberOfLines={1}>
                                  {plan.featuresShort}
                                </Text>
                              ) : null}
                            </View>
                            <View style={{ alignItems: "flex-end", gap: 2 }}>
                              <Text style={[styles.tierPrice, TABULAR_NUMS]}>{displayPrice}</Text>
                              {subPriceHint ? (
                                <Text style={styles.tierHint} numberOfLines={1}>
                                  {subPriceHint}
                                </Text>
                              ) : null}
                            </View>
                            <ChevronRight size={15} color={colors.textFaint} />
                          </Pressable>
                        );
                      })}
                    </View>

                    <Pressable
                      onPress={() => {
                        setSelectedService(null);
                        setAppliedPlanNote(null);
                        setOpen(null);
                      }}
                      style={({ pressed }) => [styles.skipTierBtn, pressed && { opacity: 0.6 }]}
                    >
                      <Text style={styles.skipTierText}>Skip — enter a custom price</Text>
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <Field
                      value={serviceQuery}
                      onChangeText={setServiceQuery}
                      onFocus={() => setBrowsing(true)}
                      placeholder="Search any service (Netflix, ChatGPT, Spotify...)"
                      accessibilityLabel="Search services"
                      autoCapitalize="none"
                    />
                    {browsing || serviceQuery ? (
                      <View style={styles.services}>
                        {shownCatalog.map((svc) => (
                          <Pressable
                            key={svc.slug}
                            onPress={() => selectCatalogService(svc)}
                            accessibilityRole="button"
                            accessibilityLabel={`${svc.name}, ${svc.plans.length} plans`}
                            style={({ pressed }) => [styles.service, pressed && { opacity: 0.5 }]}
                          >
                            <BrandIcon
                              iconKey={svc.iconKey}
                              name={svc.name}
                              bg={svc.iconBg}
                              iconUrl={svc.iconKey === "custom" ? svc.logoUrl : null}
                              size={42}
                            />
                            <Text style={styles.serviceName} numberOfLines={1}>
                              {svc.name}
                            </Text>
                            <Text style={styles.serviceMeta} numberOfLines={1}>
                              {svc.plans.length} {svc.plans.length === 1 ? "plan" : "plans"}
                            </Text>
                          </Pressable>
                        ))}
                        {shownPresets.map((p) => (
                          <Pressable
                            key={p.key}
                            onPress={() => applyPreset(p.key)}
                            accessibilityRole="button"
                            style={({ pressed }) => [styles.service, pressed && { opacity: 0.5 }]}
                          >
                            <BrandIcon iconKey={p.key} name={p.name} bg={p.bg} size={42} />
                            <Text style={styles.serviceName} numberOfLines={1}>
                              {p.key === "generic" ? "Other" : p.name}
                            </Text>
                          </Pressable>
                        ))}
                        {webMatches.map((m) => (
                          <Pressable
                            key={m.domain}
                            onPress={() => applyWebMatch(m)}
                            accessibilityRole="button"
                            accessibilityLabel={`${m.name}, ${m.domain}`}
                            style={({ pressed }) => [styles.service, pressed && { opacity: 0.5 }]}
                          >
                            <BrandIcon iconKey="custom" name={m.name} bg="#FFFFFF" iconUrl={faviconUrl(m.domain)} size={42} />
                            <Text style={styles.serviceName} numberOfLines={1}>
                              {m.name}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </>
                )}
              </View>
            ) : null}

            <Row
              label="Free trial"
              right={<Toggle label="Free trial" value={trial} onChange={toggleTrial} />}
            />
            {trial ? (
              <View style={styles.trial}>
                <Choices options={trialLengths} value={nextRenewalDate} onChange={setTrialEnd} />
                <Text style={styles.trialNote}>
                  {price ? `${currencySymbol(currency)}${price}` : "The price above"} is charged when the trial ends. You
                  will be reminded to cancel first.
                </Text>
              </View>
            ) : null}

            <Row label="Renews" value={cycleLabel} open={open === "cycle"} onPress={() => toggle("cycle")}>
              <Choices options={CYCLES} value={billingCycle} onChange={setBillingCycle} />
              {billingCycle === "custom" ? (
                <Field
                  value={intervalDays}
                  onChangeText={setIntervalDays}
                  placeholder="Days between payments"
                  accessibilityLabel="Days between payments"
                  keyboardType="number-pad"
                />
              ) : null}
            </Row>
            <Row
              label={trial ? "Trial ends" : "Next payment"}
              value={isValidDateString(nextRenewalDate) ? formatRelativeDay(nextRenewalDate, today) : "Choose a date"}
              open={open === "date"}
              onPress={() => toggle("date")}
            >
              <DatePicker
                value={isValidDateString(nextRenewalDate) ? nextRenewalDate : today}
                today={today}
                onChange={(date) => {
                  if (trial) setTrialEnd(date);
                  else setNextRenewalDate(date);
                  setOpen(null);
                }}
              />
            </Row>
            <Row
              label="Remind me"
              value={remind === 0 ? "On the day" : `${remind} day${remind === 1 ? "" : "s"} before`}
              right={
                <Stepper
                  label="Reminder days"
                  onStep={(direction) => setReminderDaysBefore(String(Math.max(0, Math.min(60, remind + direction))))}
                />
              }
            />
            <Row
              label="Cancel reminder"
              value={cancellationDate ? formatRelativeDay(cancellationDate, today) : "Off"}
              open={open === "cancel"}
              onPress={() => toggle("cancel")}
            >
              <CancelReminder
                date={cancellationDate}
                daysBefore={cancelRemind}
                renewalDate={isValidDateString(nextRenewalDate) ? nextRenewalDate : today}
                today={today}
                trial={trial}
                onChange={(date, days) => {
                  setCancellationDate(date);
                  setCancellationDaysBefore(String(days));
                }}
              />
            </Row>
            <Row label="Category" value={category} open={open === "category"} onPress={() => toggle("category")}>
              <Choices
                options={options(DEFAULT_CATEGORIES, category)}
                value={category}
                onChange={(value) => {
                  setCategory(value);
                  setOpen(null);
                }}
              />
            </Row>
            {members.length > 0 ? (
              <Row
                label="Who pays"
                value={draftSummary(split, members)}
                open={open === "who"}
                onPress={() => toggle("who")}
              >
                <SplitEditor draft={split} onChange={setSplit} />
              </Row>
            ) : null}
            <Row label="Paid with" value={paymentMethod} open={open === "payment"} onPress={() => toggle("payment")}>
              <Choices
                options={options(DEFAULT_PAYMENT_METHODS, paymentMethod)}
                value={paymentMethod}
                onChange={(value) => {
                  setPaymentMethod(value);
                  setOpen(null);
                }}
              />
            </Row>
            <Row
              label="Status"
              value={STATUSES.find((s) => s.value === status)!.label}
              open={open === "status"}
              onPress={() => toggle("status")}
            >
              <Choices
                options={STATUSES}
                value={status}
                onChange={(value) => {
                  setStatus(value);
                  setOpen(null);
                }}
              />
            </Row>
            <Row
              label="Currency and details"
              value={open === "more" ? undefined : currency}
              open={open === "more"}
              onPress={() => toggle("more")}
              last
            >
              <Choices
                options={SUPPORTED_CURRENCIES.map((c) => ({ value: c.code, label: c.code }))}
                value={currency}
                onChange={setCurrency}
              />
              <View style={styles.renew}>
                <Text style={styles.renewText}>Renews automatically</Text>
                <Toggle label="Renews automatically" value={autoRenew} onChange={setAutoRenew} />
              </View>
              <Field value={url} onChangeText={setUrl} placeholder="Link to manage or cancel" autoCapitalize="none" />
              <Field value={tagsText} onChangeText={setTagsText} placeholder="Tags, separated by commas" />
              <Field
                value={notes}
                onChangeText={setNotes}
                placeholder="Notes"
                multiline
                style={{ minHeight: 84, textAlignVertical: "top" }}
              />
            </Row>

            {editing ? (
              <View style={styles.remove}>
                <ConfirmText
                  label="Delete permanently"
                  confirmLabel={`Tap again to delete ${editing.name} and its history`}
                  onConfirm={() => run(() => onDelete(editing.id))}
                />
              </View>
            ) : null}
          </ScrollView>

          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}
          >
            <X size={18} color={colors.textSecondary} strokeWidth={2} />
          </Pressable>

          <View style={styles.footer}>
            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            <View style={{ flexDirection: "row", gap: 8 }}>
              {editing && (editing.status === "active" || editing.status === "trial") ? (
                <Pressable
                  onPress={() => run(() => onMarkPaid(editing.id))}
                  disabled={saving}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.markPaid, pressed && { opacity: 0.6 }]}
                >
                  <Text style={styles.markPaidText}>Mark paid</Text>
                </Pressable>
              ) : null}
              <PrimaryButton
                label={saving ? "Saving..." : editing ? "Save" : "Add to calendar"}
                onPress={handleSubmit}
                disabled={saving || (split.custom && splitTotal(split) !== 100)}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
        {beside ? (
          <View style={styles.side}>
            <ScrollView contentContainerStyle={styles.sideContent}>{sharing}</ScrollView>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const createStyles = (COLORS: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      backgroundColor: isDark ? "rgba(0, 0, 0, 0.55)" : "rgba(0, 0, 0, 0.18)",
    },
    backdropDocked: { justifyContent: "flex-end", padding: 0, paddingTop: 36 },
    sheet: {
      width: "100%",
      maxWidth: 440,
      maxHeight: "100%",
      borderRadius: 28,
      overflow: "hidden",
      backgroundColor: COLORS.surface,
      borderWidth: isDark ? 1 : 0,
      borderColor: COLORS.border,
      ...(Platform.OS === "web"
        ? ({ boxShadow: isDark ? "0 28px 70px rgba(0,0,0,0.65)" : "0 24px 60px rgba(20,20,40,0.18)" } as any)
        : null),
    },
    backdropBeside: { flexDirection: "row", gap: 16 },
    side: {
      width: 300,
      maxHeight: "100%",
      borderRadius: 28,
      overflow: "hidden",
      backgroundColor: COLORS.surface,
      borderWidth: isDark ? 1 : 0,
      borderColor: COLORS.border,
    },
    sideContent: { padding: 24 },
    tabs: { paddingTop: 18, paddingLeft: 24, paddingRight: 60 },
    sharingContent: { padding: 24 },
    sheetDocked: { maxWidth: 600, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
    content: { paddingHorizontal: 24, paddingTop: 34, paddingBottom: 12 },
    hero: { marginBottom: 22, alignItems: "center" },
    name: {
      width: "100%",
      marginTop: 14,
      paddingVertical: 4,
      textAlign: "center",
      fontSize: 19,
      fontWeight: "600",
      letterSpacing: -0.4,
      color: COLORS.text,
    },
    amountRow: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
    symbol: { fontSize: 42, fontWeight: "600", letterSpacing: -1, color: COLORS.text },
    amount: { padding: 0, height: 54, fontSize: 42, fontWeight: "600", letterSpacing: -1, color: COLORS.text },
    servicePickerWrap: { marginBottom: 18, gap: 14 },
    trial: { gap: 10, paddingVertical: 10 },
    trialNote: { fontSize: 13, lineHeight: 18, color: COLORS.textSecondary },
    note: { paddingHorizontal: 34, fontSize: 13, lineHeight: 18, textAlign: "center", color: COLORS.textSecondary },
    planNote: { marginTop: 4, fontSize: 12, color: COLORS.textSecondary, textAlign: "center" },
    services: { flexDirection: "row", flexWrap: "wrap", rowGap: 16 },
    service: { width: "25%", alignItems: "center", gap: 4, paddingHorizontal: 3 },
    serviceName: { maxWidth: "100%", fontSize: 12, color: COLORS.textSecondary },
    serviceMeta: { maxWidth: "100%", fontSize: 10, color: COLORS.textFaint },
    tierPicker: {
      borderRadius: 18,
      padding: 14,
      gap: 12,
      backgroundColor: COLORS.pillBg,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    tierHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
    backBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.surface,
    },
    tierTitle: { fontSize: 15, fontWeight: "600", color: COLORS.text },
    tierSubtitle: { fontSize: 12, color: COLORS.textSecondary },
    regionRow: { flexDirection: "row", gap: 6, paddingVertical: 2 },
    regionPill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 14,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    regionPillActive: {
      backgroundColor: COLORS.text,
      borderColor: COLORS.text,
    },
    regionPillText: { fontSize: 11, fontWeight: "600", color: COLORS.textSecondary },
    regionPillTextActive: { color: COLORS.surface },
    tierList: { gap: 8 },
    tierRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    tierName: { fontSize: 14, fontWeight: "600", color: COLORS.text },
    popularBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: isDark ? "rgba(52, 211, 153, 0.16)" : "rgba(16, 185, 129, 0.12)",
    },
    popularBadgeText: { fontSize: 10, fontWeight: "600", color: isDark ? "#34D399" : "#059669" },
    tierFeatures: { fontSize: 11, color: COLORS.textSecondary },
    tierPrice: { fontSize: 14, fontWeight: "700", color: COLORS.text },
    tierHint: { fontSize: 10, color: COLORS.textFaint },
    skipTierBtn: { alignItems: "center", paddingVertical: 4 },
    skipTierText: { fontSize: 12, fontWeight: "500", color: COLORS.textSecondary },
    statusBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 14,
      borderRadius: 16,
      backgroundColor: COLORS.pillBg,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    statusBannerTitle: { fontSize: 14, fontWeight: "700", color: COLORS.text },
    statusBannerSub: { fontSize: 12, lineHeight: 16, color: COLORS.textSecondary },
    resumeBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      height: 34,
      paddingHorizontal: 13,
      borderRadius: 999,
      backgroundColor: COLORS.todayBg,
    },
    resumeBtnText: { fontSize: 13, fontWeight: "600", color: COLORS.todayText },
    lifecycleWrap: { marginBottom: 12, gap: 10 },
    lifecycleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      paddingBottom: 6,
    },
    lifecycleBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 34,
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: COLORS.pillBg,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    lifecycleBtnActive: { borderColor: COLORS.borderStrong },
    lifecycleBtnText: { fontSize: 13.5, fontWeight: "600", color: COLORS.text },
    pausePicker: {
      borderRadius: 16,
      padding: 12,
      gap: 10,
      backgroundColor: COLORS.pillBg,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    pausePickerTitle: { fontSize: 12.5, lineHeight: 17, color: COLORS.textSecondary },
    pauseChoices: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
    pauseChoice: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    pauseChoiceText: { fontSize: 12.5, fontWeight: "600", color: COLORS.text },
    renew: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    renewText: { fontSize: 15, color: COLORS.text },
    remove: { paddingVertical: 14, alignItems: "center" },
    close: {
      position: "absolute",
      top: 16,
      right: 16,
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.pillBg,
    },
    footer: {
      paddingHorizontal: 24,
      paddingTop: 12,
      paddingBottom: 20,
      borderTopWidth: 1,
      borderTopColor: COLORS.divider,
      backgroundColor: COLORS.surface,
    },
    markPaid: {
      height: 48,
      paddingHorizontal: 20,
      borderRadius: 24,
      justifyContent: "center",
      backgroundColor: COLORS.pillBg,
    },
    markPaidText: { fontSize: 16, fontWeight: "600", color: COLORS.text, letterSpacing: -0.2 },
    error: { marginBottom: 10, fontSize: 14, color: COLORS.dangerRed },
  });
