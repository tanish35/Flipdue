import React, { useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Check, Pencil } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  currencySymbol,
  formatMoney,
  formatRelativeDay,
  stepRenewalDate,
  type BillingCycle,
  type CatalogService,
  type FoundSubscription,
  type Subscription,
  type SubscriptionInput,
} from "@cadence/shared";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";
import { BrandIcon } from "./BrandIcon";
import { DatePicker } from "./DatePicker";
import { Choices, Field, PrimaryButton, TextAction } from "./ui";

export function subscriptionFor(
  service: CatalogService,
  amount: number,
  currency: string,
  cycle: BillingCycle,
  nextRenewalDate: string,
): SubscriptionInput {
  return {
    name: service.name,
    iconKey: service.iconKey,
    iconBg: service.iconBg,
    iconUrl: service.iconKey === "custom" ? service.logoUrl : null,
    price: amount,
    currency,
    billingCycle: cycle,
    nextRenewalDate,
    category: service.category,
    url: service.websiteUrl,
  };
}

const oneCycleFrom = (today: string, cycle: BillingCycle) => stepRenewalDate(today, cycle, 1);

const PER: Partial<Record<BillingCycle, string>> = { monthly: "month", yearly: "year", quarterly: "quarter", weekly: "week" };
const CYCLE_CHOICES: Array<{ value: BillingCycle; label: string }> = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "weekly", label: "Weekly" },
];

const priceLabel = (amount: number, currency: string, cycle: BillingCycle) =>
  `${formatMoney(amount, currency)} / ${PER[cycle] ?? cycle}`;

function Sheet({
  title,
  subtitle,
  onClose,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingTop: insets.top + 24 }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <ScrollView style={styles.list} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          <View style={styles.footer}>{footer}</View>
        </View>
      </View>
    </Modal>
  );
}

interface Pick {
  /** Plan index, or -1 for a custom plan entered inline. */
  plan: number;
  date: string | null;
  customPrice: string;
  customCycle: BillingCycle;
}

/** Apps found on the phone. Nothing is added until it is ticked. */
export function SuggestionsSheet({
  services,
  today,
  defaultCurrency,
  onAdd,
  onEditDraft,
  onClose,
}: {
  services: CatalogService[];
  today: string;
  defaultCurrency?: string;
  onAdd: (inputs: SubscriptionInput[]) => Promise<void>;
  /** Opens the full SubscriptionModal prefilled with this service so every field can be edited. */
  onEditDraft?: (input: SubscriptionInput, service: CatalogService) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [picking, setPicking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = Object.keys(picks).length;

  const plansOf = (service: CatalogService) => service.plans.filter((p) => p.resolvedPrice);

  const toggle = (service: CatalogService) =>
    setPicks((prev) => {
      const next = { ...prev };
      if (next[service.slug]) {
        delete next[service.slug];
      } else {
        const plans = plansOf(service);
        next[service.slug] = {
          plan: plans.length ? Math.max(0, plans.findIndex((p) => p.isPopular)) : -1,
          date: null,
          customPrice: "",
          customCycle: "monthly",
        };
      }
      return next;
    });

  const buildInput = (service: CatalogService, pick: Pick): SubscriptionInput | null => {
    const plans = plansOf(service);
    if (pick.plan === -1 || !plans[pick.plan]) {
      const amount = Number(pick.customPrice.replace(",", "."));
      if (!pick.customPrice.trim() || !Number.isFinite(amount) || amount < 0) return null;
      const cur = plans[0]?.resolvedPrice?.currency ?? defaultCurrency ?? service.defaultCurrency ?? "USD";
      return subscriptionFor(
        service,
        amount,
        cur,
        pick.customCycle,
        pick.date ?? oneCycleFrom(today, pick.customCycle),
      );
    }
    const plan = plans[pick.plan]!;
    const price = plan.resolvedPrice!;
    return subscriptionFor(
      service,
      price.amount,
      price.currency,
      plan.billingCycle,
      pick.date ?? oneCycleFrom(today, plan.billingCycle),
    );
  };

  const openFullEditor = (service: CatalogService, pick?: Pick) => {
    if (!onEditDraft) return;
    const plans = plansOf(service);
    const chosen = pick && pick.plan >= 0 ? plans[pick.plan] : plans[0];
    const cur = chosen?.resolvedPrice?.currency ?? defaultCurrency ?? service.defaultCurrency ?? "USD";
    const cycle: BillingCycle =
      pick?.plan === -1 ? pick.customCycle : chosen?.billingCycle ?? "monthly";
    const parsedCustom = pick?.customPrice ? Number(pick.customPrice.replace(",", ".")) : NaN;
    const amount =
      pick?.plan === -1 && Number.isFinite(parsedCustom) && parsedCustom >= 0
        ? parsedCustom
        : chosen?.resolvedPrice?.amount ?? 0;
    const date = pick?.date ?? oneCycleFrom(today, cycle);
    onEditDraft(subscriptionFor(service, amount, cur, cycle, date), service);
  };

  const add = async () => {
    const inputs: SubscriptionInput[] = [];
    for (const service of services) {
      const pick = picks[service.slug];
      if (!pick) continue;
      const input = buildInput(service, pick);
      if (!input) {
        setError(`Enter a custom price for ${service.name}, or tap Edit to customize it.`);
        return;
      }
      inputs.push(input);
    }
    setBusy(true);
    setError(null);
    try {
      await onAdd(inputs);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add these.");
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={services.length ? "Do you pay for any of these?" : "Nothing new found"}
      subtitle={
        services.length
          ? "Tick the ones you pay for. Pick a plan, enter a custom price, or tap Edit to customize everything."
          : "Every subscription app we recognise is already in your list."
      }
      onClose={onClose}
      footer={
        <>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {services.length ? (
            <PrimaryButton
              label={busy ? "Adding…" : count ? `Add ${count}` : "Tick to add"}
              onPress={add}
              disabled={busy || count === 0}
            />
          ) : null}
          <TextAction label={services.length ? "Not now" : "Close"} onPress={onClose} />
        </>
      }
    >
      {services.map((service) => {
        const pick = picks[service.slug];
        const plans = plansOf(service);
        const cur = plans[0]?.resolvedPrice?.currency ?? defaultCurrency ?? service.defaultCurrency ?? "USD";
        const activeCycle: BillingCycle =
          pick && pick.plan >= 0 && plans[pick.plan] ? plans[pick.plan]!.billingCycle : pick?.customCycle ?? "monthly";
        const isCustom = pick?.plan === -1;

        return (
          <View key={service.slug} style={styles.item}>
            <Pressable
              onPress={() => toggle(service)}
              role="checkbox"
              aria-checked={Boolean(pick)}
              accessibilityLabel={service.name}
              style={styles.row}
            >
              <BrandIcon iconKey={service.iconKey} name={service.name} bg={service.iconBg} iconUrl={service.logoUrl} size={38} />
              <Text style={styles.name}>{service.name}</Text>
              <View style={[styles.box, pick && styles.boxOn]}>
                {pick ? <Check size={15} color={colors.todayText} strokeWidth={3} /> : null}
              </View>
            </Pressable>

            {pick ? (
              <View style={styles.detail}>
                <Choices
                  options={[
                    ...plans.map((p, i) => ({
                      value: String(i),
                      label: `${p.name} ${priceLabel(p.resolvedPrice!.amount, p.resolvedPrice!.currency, p.billingCycle)}`,
                    })),
                    { value: "-1", label: "Custom" },
                  ]}
                  value={String(pick.plan)}
                  onChange={(value) => {
                    setError(null);
                    setPicks((prev) => ({ ...prev, [service.slug]: { ...pick, plan: Number(value) } }));
                  }}
                />

                {isCustom ? (
                  <View style={styles.customBox}>
                    <Field
                      value={pick.customPrice}
                      onChangeText={(val) => {
                        setError(null);
                        setPicks((prev) => ({ ...prev, [service.slug]: { ...pick, customPrice: val } }));
                      }}
                      placeholder={`Price (${currencySymbol(cur)})`}
                      keyboardType="decimal-pad"
                      accessibilityLabel={`Custom price for ${service.name}`}
                    />
                    <Choices<BillingCycle>
                      options={CYCLE_CHOICES}
                      value={pick.customCycle}
                      onChange={(customCycle) =>
                        setPicks((prev) => ({ ...prev, [service.slug]: { ...pick, customCycle } }))
                      }
                    />
                  </View>
                ) : null}

                <View style={styles.actionRow}>
                  <TextAction
                    label={`Next ${formatRelativeDay(pick.date ?? oneCycleFrom(today, activeCycle), today)} · Change`}
                    onPress={() => setPicking((open) => (open === service.slug ? null : service.slug))}
                  />
                  {onEditDraft ? (
                    <Pressable
                      onPress={() => openFullEditor(service, pick)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit all details for ${service.name}`}
                      style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.7 }]}
                    >
                      <Pencil size={12} color={colors.text} strokeWidth={2.2} />
                      <Text style={styles.editBtnText}>Edit</Text>
                    </Pressable>
                  ) : null}
                </View>

                {picking === service.slug ? (
                  <DatePicker
                    value={pick.date ?? oneCycleFrom(today, activeCycle)}
                    today={today}
                    onChange={(date) => {
                      setPicks((prev) => ({ ...prev, [service.slug]: { ...pick, date } }));
                      setPicking(null);
                    }}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </Sheet>
  );
}

export interface ImportRow {
  service: CatalogService;
  found: FoundSubscription;
  /** Set once it is in the list. */
  id: string | null;
  /** The entry already in the list, if there is one. */
  tracked: Subscription | null;
}

export type ImportState = { status: "reading" } | { status: "failed"; message: string } | { status: "done"; rows: ImportRow[] };

/** What a shared screenshot turned into. */
export function ImportSheet({
  state,
  today,
  onAdd,
  onUndo,
  onEdit,
  onEditDraft,
  onUpdate,
  onClose,
}: {
  state: ImportState;
  today: string;
  onAdd: (row: ImportRow) => void;
  onUndo: (row: ImportRow) => void;
  onEdit: (id: string) => void;
  /** Opens the full SubscriptionModal prefilled with what the screenshot found. */
  onEditDraft?: (row: ImportRow) => void;
  /** Opens one already in the list, filled with what the screenshot shows. */
  onUpdate: (row: ImportRow) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const rows = state.status === "done" ? state.rows : [];
  const added = rows.filter((r) => r.id).length;

  const title =
    state.status === "reading"
      ? "Reading your screenshot"
      : state.status === "failed"
        ? "Couldn't read that"
        : added
          ? `Added ${added} subscription${added === 1 ? "" : "s"}`
          : rows.length
            ? "Check these"
            : "No subscriptions found";

  return (
    <Sheet
      title={title}
      subtitle={
        state.status === "failed"
          ? state.message
          : state.status === "done" && !rows.length
            ? "Try a screenshot that shows the service names and amounts."
            : added
              ? "Check the amounts and dates. Tap a name to change it."
              : undefined
      }
      onClose={onClose}
      footer={<PrimaryButton label="Done" onPress={onClose} />}
    >
      {state.status === "reading" ? <ActivityIndicator color={colors.text} style={{ marginVertical: 28 }} /> : null}
      {rows.map((row) => {
        const { service, found } = row;
        const date = found.nextRenewalDate;
        return (
          <View key={service.slug} style={styles.row}>
            <BrandIcon iconKey={service.iconKey} name={service.name} bg={service.iconBg} iconUrl={service.logoUrl} size={38} />
            <Pressable
              style={styles.text}
              onPress={() => (row.id ? onEdit(row.id) : row.tracked ? onUpdate(row) : onEditDraft?.(row))}
              accessibilityRole="button"
            >
              <Text style={styles.name}>{service.name}</Text>
              <Text style={styles.meta}>
                {found.amount === null
                  ? "Amount not found"
                  : `${found.priceGuessed ? "Usually " : ""}${priceLabel(found.amount, found.currency, found.cycle)}`}
              </Text>
              <Text style={[styles.meta, !date && !row.tracked && { color: colors.warnAmber }]}>
                {row.tracked
                  ? "Maybe already added"
                  : date
                    ? `Next ${formatRelativeDay(date, today)}`
                    : "No date found, check it"}
              </Text>
            </Pressable>
            <View style={styles.rowActions}>
              {row.id ? (
                <TextAction label="Undo" onPress={() => onUndo(row)} />
              ) : row.tracked ? (
                <TextAction label="Update" onPress={() => onUpdate(row)} />
              ) : (
                <>
                  {onEditDraft ? <TextAction label="Edit" onPress={() => onEditDraft(row)} /> : null}
                  {found.amount !== null ? <TextAction label="Add" onPress={() => onAdd(row)} /> : null}
                </>
              )}
            </View>
          </View>
        );
      })}
    </Sheet>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
    sheet: {
      width: "100%",
      maxWidth: 600,
      maxHeight: "100%",
      alignSelf: "center",
      paddingHorizontal: 22,
      paddingTop: 22,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      backgroundColor: COLORS.surface,
    },
    title: { fontSize: 22, fontWeight: "700", letterSpacing: -0.4, color: COLORS.text },
    subtitle: { marginTop: 6, fontSize: 14, lineHeight: 20, color: COLORS.textSecondary },
    list: { flexGrow: 0, flexShrink: 1, marginTop: 10 },
    item: { borderBottomWidth: 1, borderBottomColor: COLORS.divider },
    row: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9 },
    text: { flex: 1, minWidth: 0 },
    name: { flex: 1, fontSize: 16, fontWeight: "600", color: COLORS.text },
    meta: { marginTop: 1, fontSize: 13, color: COLORS.textSecondary },
    box: {
      width: 24,
      height: 24,
      borderRadius: 8,
      borderWidth: 2,
      borderColor: COLORS.borderStrong,
      alignItems: "center",
      justifyContent: "center",
    },
    boxOn: { backgroundColor: COLORS.todayBg, borderColor: COLORS.todayBg },
    detail: { gap: 12, paddingBottom: 14 },
    customBox: { gap: 9 },
    actionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    rowActions: { flexDirection: "row", alignItems: "center", gap: 14 },
    editBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      height: 30,
      paddingHorizontal: 11,
      borderRadius: 999,
      backgroundColor: COLORS.pillBg,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    editBtnText: { fontSize: 12.5, fontWeight: "600", color: COLORS.text },
    footer: { gap: 12, paddingTop: 14, alignItems: "stretch" },
    error: { fontSize: 14, color: COLORS.dangerRed },
  });
