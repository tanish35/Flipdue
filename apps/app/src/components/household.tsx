import React, { createContext, useContext, useMemo, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import {
  MAX_MEMBERS,
  convertCurrency,
  formatMoney,
  monthlyEquivalent,
  percentFor,
  splitEqually,
  type Due,
  type ExchangeRatesPayload,
  type Member,
  type Subscription,
  type SubscriptionShare,
} from "@cadence/shared";
import { api, type DuesResponse } from "../lib/api";
import { BrandIcon } from "./BrandIcon";
import { useTheme } from "../lib/themeContext";
import type { ThemeColors } from "../theme";
import { Choices, ConfirmText, Field, PrimaryButton, Row, SectionTitle, TextAction, Toggle } from "./ui";

export const MembersContext = createContext<Member[]>([]);

/** "all" shows everyone, "you" the account owner, anything else is a member id. */
export type PersonFilter = string;

const personId = (filter: PersonFilter) => (filter === "you" ? null : filter);

const peopleOptions = (members: Member[]) => [
  { value: "you", label: "You" },
  ...members.map((m) => ({ value: m.id, label: m.name })),
];

/** What one person pays towards: their subscriptions, priced at their share. */
export function subscriptionsFor(subs: Subscription[], filter: PersonFilter): Subscription[] {
  if (filter === "all") return subs;
  return subs.flatMap((sub) => {
    const percent = percentFor(sub.shares, personId(filter));
    return percent ? [{ ...sub, price: (sub.price * percent) / 100 }] : [];
  });
}

/** Coloured initials for anything that isn't wholly yours. */
export function WhoBadges({ shares }: { shares: SubscriptionShare[] }) {
  const members = useContext(MembersContext);
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  if (shares.length === 0) return null;
  const people = shares.map((s) => {
    const member = members.find((m) => m.id === s.memberId);
    return { key: s.memberId ?? "you", name: member?.name ?? "You", color: member?.color ?? colors.textMuted };
  });
  return (
    <View style={styles.badges} accessibilityLabel={`Paid by ${people.map((p) => p.name).join(", ")}`}>
      {people.map((p) => (
        <View key={p.key} style={[styles.badge, { backgroundColor: p.color }]}>
          <Text style={styles.badgeText}>{p.name.slice(0, 1).toUpperCase()}</Text>
        </View>
      ))}
    </View>
  );
}

export function PersonPicker({ value, onChange }: { value: PersonFilter; onChange: (value: PersonFilter) => void }) {
  const members = useContext(MembersContext);
  if (members.length === 0) return null;
  return <Choices options={[{ value: "all", label: "Everyone" }, ...peopleOptions(members)]} value={value} onChange={onChange} />;
}

/** The "Who pays" part of the subscription form. Percentages are kept as typed text. */
export type SplitDraft = { custom: boolean; owner: PersonFilter; percents: Record<string, string> };

export function draftFromShares(shares: SubscriptionShare[]): SplitDraft {
  const custom = shares.length > 1;
  return {
    custom,
    owner: !custom && shares[0]?.memberId ? shares[0].memberId : "you",
    percents: custom ? Object.fromEntries(shares.map((s) => [s.memberId ?? "you", String(s.percent)])) : {},
  };
}

export function sharesFromDraft(draft: SplitDraft): SubscriptionShare[] {
  if (!draft.custom) return draft.owner === "you" ? [] : [{ memberId: draft.owner, percent: 100 }];
  return Object.entries(draft.percents)
    .filter(([, text]) => text.trim() !== "" && Number(text.replace(",", ".")) !== 0)
    .map(([key, text]) => ({ memberId: personId(key), percent: Number(text.replace(",", ".")) }));
}

export function draftSummary(draft: SplitDraft, members: Member[]): string {
  if (draft.custom) return "Custom split";
  return members.find((m) => m.id === draft.owner)?.name ?? "You";
}

export function splitTotal(draft: SplitDraft): number {
  return Math.round(sharesFromDraft(draft).reduce((sum, s) => sum + (s.percent || 0), 0) * 100) / 100;
}

export function SplitEditor({ draft, onChange }: { draft: SplitDraft; onChange: (draft: SplitDraft) => void }) {
  const members = useContext(MembersContext);
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const people = peopleOptions(members);

  // Splits among the people who already have a number, or everyone if fewer than two do.
  const equalise = () => {
    const filled = people.filter((p) => Number(draft.percents[p.value]) > 0);
    const chosen = filled.length > 1 ? filled : people;
    const shares = splitEqually(chosen.map((p) => personId(p.value)));
    onChange({ ...draft, percents: Object.fromEntries(shares.map((s) => [s.memberId ?? "you", String(s.percent)])) });
  };

  const total = splitTotal(draft);

  return (
    <View style={styles.editor}>
      {draft.custom ? (
        <>
          {people.map((p) => (
            <View key={p.value} style={styles.inline}>
              <Text style={styles.label} numberOfLines={1}>
                {p.label}
              </Text>
              <Field
                value={draft.percents[p.value] ?? ""}
                onChangeText={(text) => onChange({ ...draft, percents: { ...draft.percents, [p.value]: text } })}
                placeholder="0"
                keyboardType="decimal-pad"
                accessibilityLabel={`${p.label} percentage`}
                style={styles.percent}
              />
              <Text style={styles.status}>%</Text>
            </View>
          ))}
          <View style={styles.actions}>
            <TextAction label="Split equally" onPress={equalise} />
            <Text style={[styles.status, total !== 100 && { color: colors.dangerRed }]}>Total {total}%</Text>
          </View>
        </>
      ) : (
        <Choices options={people} value={draft.owner} onChange={(owner) => onChange({ ...draft, owner })} />
      )}
      <View style={[styles.inline, { justifyContent: "space-between" }]}>
        <Text style={styles.label}>Custom split</Text>
        <Toggle label="Custom split" value={draft.custom} onChange={(custom) => onChange({ ...draft, custom })} />
      </View>
    </View>
  );
}

const MY_STATUS = { unpaid: "Unpaid", claimed: "Waiting for them to confirm", paid: "Paid" } as const;

const EMAIL_STATUS = {
  none: "No reminder emails",
  pending: "Waiting for them to confirm",
  confirmed: "Gets reminder emails",
  unsubscribed: "Unsubscribed",
} as const;

export function HouseholdView({
  subscriptions,
  currency,
  rates,
  emailAvailable,
  onChanged,
  onEditSubscription,
  dues,
  upiId,
  onDuesChanged,
  onSaveUpi,
}: {
  dues: DuesResponse;
  upiId: string | null;
  onDuesChanged: () => Promise<void>;
  onSaveUpi: (upiId: string | null) => Promise<void>;
  subscriptions: Subscription[];
  currency: string;
  rates: ExchangeRatesPayload | null;
  emailAvailable: boolean;
  onChanged: () => Promise<void>;
  onEditSubscription: (sub: Subscription) => void;
}) {
  const members = useContext(MembersContext);
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [upiText, setUpiText] = useState(upiId ?? "");

  // Payment actions only need the dues again, not the whole workspace.
  const settle = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await onDuesChanged();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "That did not go through. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const claimed = dues.owed.filter((d) => d.status === "claimed");
  const outstanding = (memberId: string) => dues.owed.filter((d) => d.memberId === memberId && d.status !== "paid");
  const owes = (list: Due[]) => {
    // Dues can be in more than one currency, for example from before a UPI ID was added.
    const totals = new Map<string, number>();
    for (const d of list) totals.set(d.currency, (totals.get(d.currency) ?? 0) + d.amount);
    return [...totals].map(([code, amount]) => formatMoney(amount, code)).join(" + ");
  };

  const toggle = (key: string) => {
    const member = members.find((m) => m.id === key);
    setName(member?.name ?? "");
    setEmail(member?.email ?? "");
    setMessage(null);
    setOpen((prev) => (prev === key ? null : key));
  };

  const run = async (action: () => Promise<{ emailError?: string | null } | unknown>, done?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = (await action()) as { emailError?: string | null };
      await onChanged();
      setOpen(null);
      setMessage(res?.emailError ?? done ?? null);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "That did not go through. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const fields = (
    <>
      <Field value={name} onChangeText={setName} placeholder="Name" accessibilityLabel="Member name" />
      {emailAvailable ? (
        <Field
          value={email}
          onChangeText={setEmail}
          placeholder="Email for reminders (optional)"
          keyboardType="email-address"
          autoCapitalize="none"
          accessibilityLabel="Member email"
        />
      ) : (
        <Text style={styles.status}>Email isn't set up on this server.</Text>
      )}
    </>
  );
  const emailInput = () => (emailAvailable ? { email: email.trim() || null } : {});

  const running = subscriptions.filter((s) => s.status === "active" || s.status === "trial");
  const monthly = (s: Subscription) =>
    convertCurrency(monthlyEquivalent(s.price, s.billingCycle, s.intervalDays), s.currency, currency, rates);
  const people = [{ id: "you", member: null as Member | null }, ...members.map((m) => ({ id: m.id, member: m }))];

  return (
    <View style={styles.page}>
      {dues.invites.length > 0 || dues.mine.length > 0 ? (
        <View style={styles.block}>
          <SectionTitle>Shared with you</SectionTitle>
          {dues.invites.map((invite) => (
            <Row key={invite.memberId} label={`${invite.ownerName} added you`} detail={invite.ownerEmail}>
              <View style={styles.actions}>
                <TextAction label="Accept" onPress={() => settle(() => api.respondInvite(invite.memberId, true))} />
                <TextAction label="Decline" onPress={() => settle(() => api.respondInvite(invite.memberId, false))} />
              </View>
            </Row>
          ))}
          {dues.mine.map((due) => (
            <Row
              key={due.id}
              label={due.subscriptionName}
              detail={`To ${due.ownerName}, renews ${due.renewalDate}. ${MY_STATUS[due.status]}.`}
              value={formatMoney(due.amount, due.currency)}
            >
              {due.status === "unpaid" ? (
                <View style={styles.actions}>
                  {due.canPayByUpi ? (
                    <TextAction label="Pay with UPI" onPress={() => Linking.openURL(api.payUrl(due.payToken))} />
                  ) : null}
                  <TextAction label="I've paid" onPress={() => settle(() => api.claimDue(due.id))} />
                </View>
              ) : null}
            </Row>
          ))}
        </View>
      ) : null}

      {claimed.length > 0 ? (
        <View style={styles.block}>
          <SectionTitle>Waiting for you to confirm</SectionTitle>
          {claimed.map((due) => (
            <Row
              key={due.id}
              label={`${due.memberName} says they've paid`}
              detail={`${due.subscriptionName}, ${due.renewalDate}`}
              value={formatMoney(due.amount, due.currency)}
            >
              <View style={styles.actions}>
                <TextAction label="Confirm" onPress={() => settle(() => api.updateDue(due.id, "paid"))} />
                <TextAction label="Not received" onPress={() => settle(() => api.updateDue(due.id, "unpaid"))} />
              </View>
            </Row>
          ))}
        </View>
      ) : null}

      <SectionTitle>Who pays, per month</SectionTitle>
      {people.map(({ id, member }) => {
        const theirs = subscriptionsFor(running, id);
        const total = theirs.reduce((sum, s) => sum + monthly(s), 0);
        const count = `${theirs.length} subscription${theirs.length === 1 ? "" : "s"}`;
        return (
          <Row
            key={id}
            label={member?.name ?? "You"}
            detail={[
              count,
              member && outstanding(id).length ? `Owes ${owes(outstanding(id))}` : null,
              member?.email ? EMAIL_STATUS[member.emailStatus] : null,
            ]
              .filter(Boolean)
              .join(". ")}
            value={formatMoney(total, currency)}
            right={<View style={[styles.dot, { backgroundColor: member?.color ?? colors.textMuted }]} />}
            open={open === id}
            onPress={() => toggle(id)}
          >
            {theirs.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => onEditSubscription(s)}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${s.name}`}
                style={({ pressed }) => [styles.inline, pressed && { opacity: 0.55 }]}
              >
                <BrandIcon iconKey={s.iconKey} name={s.name} bg={s.iconBg} iconUrl={s.iconUrl} size={26} />
                <Text style={styles.label} numberOfLines={1}>
                  {s.name}
                </Text>
                <Text style={styles.status}>{formatMoney(monthly(s), currency)}</Text>
              </Pressable>
            ))}
            {member
              ? outstanding(id).map((due) => (
                  <View key={due.id} style={styles.inline}>
                    <Text style={styles.label} numberOfLines={1}>
                      {due.subscriptionName}, {due.renewalDate}: {formatMoney(due.amount, due.currency)}
                    </Text>
                    <TextAction label="Mark paid" onPress={() => settle(() => api.updateDue(due.id, "paid"))} />
                  </View>
                ))
              : null}
            {member ? (
              <>
                {fields}
                <PrimaryButton
                  label="Save"
                  disabled={busy}
                  onPress={() => run(() => api.updateMember(member.id, { name, ...emailInput() }))}
                />
                <View style={styles.actions}>
                  {member.emailStatus === "pending" && emailAvailable ? (
                    <TextAction
                      label="Resend confirmation"
                      onPress={() => run(() => api.resendConfirmation(member.id), "Confirmation sent.")}
                    />
                  ) : null}
                  <ConfirmText
                    label="Remove"
                    confirmLabel="Their share moves to you"
                    onConfirm={() => run(() => api.deleteMember(member.id))}
                  />
                </View>
              </>
            ) : null}
          </Row>
        );
      })}
      {members.length < MAX_MEMBERS ? (
        <Row
          label="Add a member"
          detail={members.length ? undefined : "Add the people you share costs with"}
          open={open === "new"}
          onPress={() => toggle("new")}
          last
        >
          {fields}
          <PrimaryButton
            label="Add member"
            disabled={busy || !name.trim()}
            onPress={() => run(() => api.createMember({ name, ...emailInput() }))}
          />
        </Row>
      ) : null}
      {message ? <Text style={styles.status}>{message}</Text> : null}

      <View style={styles.block}>
        <SectionTitle>Getting paid</SectionTitle>
        <Row
          label="Your UPI ID"
          detail="Shown with a QR code to confirmed members"
          value={upiId ?? "None"}
          open={open === "upi"}
          onPress={() => toggle("upi")}
          last
        >
          <Field
            value={upiText}
            onChangeText={setUpiText}
            placeholder="name@bank"
            autoCapitalize="none"
            accessibilityLabel="UPI ID"
          />
          <PrimaryButton
            label="Save"
            disabled={busy}
            onPress={() =>
              settle(async () => {
                await onSaveUpi(upiText.trim() || null);
                setOpen(null);
              })
            }
          />
        </Row>
      </View>
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    page: { width: "100%", gap: 4 },
    block: { gap: 4, marginBottom: 32 },
    badges: { flexDirection: "row", gap: 2 },
    badge: { width: 17, height: 17, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    badgeText: { fontSize: 9.5, fontWeight: "700", color: "#FFFFFF" },
    dot: { width: 10, height: 10, borderRadius: 5 },
    editor: { gap: 12 },
    inline: { flexDirection: "row", alignItems: "center", gap: 8 },
    label: { flex: 1, fontSize: 14.5, color: COLORS.text },
    percent: { width: 84, textAlign: "right" },
    actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 20 },
    status: { fontSize: 13.5, lineHeight: 19, color: COLORS.textSecondary },
  });
