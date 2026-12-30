import React, { useEffect, useMemo, useState } from "react";
import { Image, Linking, Platform, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as ExpoLinking from "expo-linking";
import {
  SUPPORTED_CURRENCIES,
  formatMoney,
  type GoogleCalendarStatus,
  type NotificationChannel,
  type NotificationChannelType,
  type Subscription,
  type UserProfile,
} from "@cadence/shared";
import { api } from "../lib/api";
import {
  disableDeviceNotifications,
  enableDeviceNotifications,
  getDeviceNotificationState,
  getNotificationCapabilities,
  sendTestDeviceNotification,
  type DeviceNotificationState,
} from "../lib/notifications";
import { isTauriEnvironment, usesBearerAuth } from "../lib/storage";
import {
  canSelfUpdate,
  checkForUpdate,
  getAutoCheckUpdates,
  getInstalledVersion,
  isNativeApp,
  setAutoCheckUpdates,
  type AppUpdate,
} from "../lib/updates";
import { AppearanceSection } from "./AppearanceSection";
import { TimePicker } from "./TimePicker";
import { TestResultPopup, type TestResult } from "./TestResultPopup";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";
import { Choices, ConfirmText, Field, PillButton, PrimaryButton, Row, SectionTitle, TextAction, Toggle } from "./ui";
import { RadarSetup } from "./RadarSetup";
import type { Radar } from "../lib/useRadar";

interface SettingsViewProps {
  radar: Radar;
  user: UserProfile;
  subscriptions: Subscription[];
  today: string;
  subscriptionCount: number;
  gcalBanner?: string | null;
  onUserUpdated: (user: UserProfile) => void;
  onDataImported: () => Promise<void>;
  onLogout: () => Promise<void>;
}

const CHANNEL_TYPES: Array<{ value: NotificationChannelType; label: string }> = [
  { value: "telegram", label: "Telegram" },
  { value: "discord", label: "Discord" },
  { value: "email", label: "Email" },
  { value: "webhook", label: "Webhook" },
];

// Browsers are added by the switch above, not from the list of channel types.
const TYPE_LABEL = new Map<NotificationChannelType, string>([
  ...CHANNEL_TYPES.map((t) => [t.value, t.label] as const),
  ["push", "Browser notifications"],
]);
const CURRENCY_OPTIONS = SUPPORTED_CURRENCIES.map((c) => ({ value: c.code, label: c.code }));

type OpenRow = "time" | "currency" | "budget" | "feed" | "channel" | "import" | null;

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

export function SettingsView({
  radar,
  user,
  subscriptions,
  today,
  subscriptionCount,
  gcalBanner,
  onUserUpdated,
  onDataImported,
  onLogout,
}: SettingsViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [open, setOpen] = useState<OpenRow>(null);
  const [autoCheckUpdates, setAutoCheckUpdatesState] = useState(true);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<AppUpdate | null>(null);
  const nativeApp = isNativeApp();
  const selfUpdate = canSelfUpdate();
  const appVersion = getInstalledVersion();
  const [budgetText, setBudgetText] = useState(user.monthlyBudget ? String(user.monthlyBudget) : "");
  const [prefsMsg, setPrefsMsg] = useState<string | null>(null);

  const [channels, setChannels] = useState<NotificationChannel[]>([]);
  const [chType, setChType] = useState<NotificationChannelType>("telegram");
  const [chLabel, setChLabel] = useState("");
  const [chField1, setChField1] = useState("");
  const [chSecret1, setChSecret1] = useState("");
  const [chStatus, setChStatus] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [emailMode, setEmailMode] = useState<"builtin" | "custom">("builtin");
  const [chFrom, setChFrom] = useState("");

  const [importJson, setImportJson] = useState("");
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [copiedIcs, setCopiedIcs] = useState(false);

  const [gcal, setGcal] = useState<GoogleCalendarStatus | null>(null);
  const [gcalBusy, setGcalBusy] = useState(false);
  const [gcalMsg, setGcalMsg] = useState<string | null>(gcalBanner ?? null);

  const notifCaps = useMemo(() => getNotificationCapabilities(), []);
  const [deviceNotif, setDeviceNotif] = useState<DeviceNotificationState>({
    enabled: false,
    permission: "prompt",
    scheduledCount: 0,
    lastError: null,
  });
  const [deviceNotifBusy, setDeviceNotifBusy] = useState(false);
  const [deviceNotifMsg, setDeviceNotifMsg] = useState<string | null>(null);

  const icsUrl = api.icsUrl(user.icsToken);
  const googleSubscribeUrl = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(
    icsUrl.replace(/^https?:\/\//i, "webcal://"),
  )}`;

  const toggle = (key: OpenRow) => setOpen((prev) => (prev === key ? null : key));

  useEffect(() => {
    if (gcalBanner) setGcalMsg(gcalBanner);
  }, [gcalBanner]);

  const loadGcalStatus = () => {
    api
      .gcalStatus()
      .then((res) => setGcal(res))
      .catch(() => {});
  };

  useEffect(() => {
    api
      .listChannels()
      .then((res) => setChannels(res.channels))
      .catch(() => {});
    loadGcalStatus();
    getDeviceNotificationState()
      .then((st) => setDeviceNotif(st))
      .catch(() => undefined);
    if (nativeApp) {
      getAutoCheckUpdates()
        .then(setAutoCheckUpdatesState)
        .catch(() => undefined);
    }
  }, [nativeApp]);

  const handleToggleAutoUpdates = async (next: boolean) => {
    setAutoCheckUpdatesState(next);
    setUpdateMsg(next ? "Automatic update checks enabled." : "Automatic update checks paused.");
    if (!next) setAvailableUpdate(null);
    await setAutoCheckUpdates(next);
  };

  const handleManualUpdateCheck = async () => {
    setUpdateBusy(true);
    setUpdateMsg(null);
    setAvailableUpdate(null);
    try {
      const found = await checkForUpdate();
      if (!found) {
        setUpdateMsg(`You're on the latest version (${appVersion}).`);
      } else {
        setAvailableUpdate(found);
        setUpdateMsg(`Version ${found.version} is available.`);
      }
    } catch {
      setUpdateMsg("Could not check for updates right now.");
    } finally {
      setUpdateBusy(false);
    }
  };

  const handleInstallAvailableUpdate = async () => {
    if (!availableUpdate) return;
    setUpdateBusy(true);
    setUpdateMsg("Downloading update...");
    try {
      const res = await availableUpdate.install();
      if (res === "permission") {
        setUpdateMsg("Allow installs from Flipdue in Android settings, then tap Update again.");
      }
    } catch {
      setUpdateMsg("The update did not download. Check your connection and try again.");
    } finally {
      setUpdateBusy(false);
    }
  };

  const handleToggleDeviceNotif = async (next: boolean) => {
    setDeviceNotifBusy(true);
    setDeviceNotifMsg(null);
    try {
      if (next) {
        const res = await enableDeviceNotifications(subscriptions, user, today);
        setDeviceNotif(res);
        setDeviceNotifMsg(
          res.lastError ??
            (notifCaps.schedulesOffline
              ? `Scheduled ${res.scheduledCount} upcoming alerts on this device.`
              : "Alerts are on."),
        );
      } else {
        await disableDeviceNotifications();
        setDeviceNotif((prev) => ({ ...prev, enabled: false, scheduledCount: 0, lastError: null }));
        setDeviceNotifMsg("Alerts are off.");
      }
    } catch (err) {
      setDeviceNotifMsg(err instanceof Error ? err.message : "Could not update notification settings.");
    } finally {
      setDeviceNotifBusy(false);
      // Turning this browser on or off adds or removes a channel.
      api.listChannels().then((res) => setChannels(res.channels)).catch(() => undefined);
    }
  };

  const handleTestDeviceNotif = async () => {
    setDeviceNotifBusy(true);
    setDeviceNotifMsg(null);
    try {
      await sendTestDeviceNotification();
      setDeviceNotifMsg("Test sent. If nothing appears, check your system notification settings.");
    } catch (err) {
      setDeviceNotifMsg(err instanceof Error ? err.message : "Could not send test notification.");
    } finally {
      // Permission may have changed since the screen was drawn.
      setDeviceNotif(await getDeviceNotificationState());
      setDeviceNotifBusy(false);
    }
  };

  const handleConnectGcal = async () => {
    setGcalBusy(true);
    setGcalMsg(null);
    try {
      if (!usesBearerAuth()) {
        const res = await api.gcalStart("web");
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.location.href = res.authUrl;
        }
        return;
      }
      if (isTauriEnvironment()) {
        const res = await api.gcalStart("native", "cadence://gcal");
        await Linking.openURL(res.authUrl);
        setGcalMsg("Approve access in your browser, then return here.");
        return;
      }
      const redirectUri = ExpoLinking.createURL("gcal");
      const res = await api.gcalStart("native", redirectUri);
      const result = await WebBrowser.openAuthSessionAsync(res.authUrl, redirectUri);
      if (result.type === "success") {
        loadGcalStatus();
        setGcalMsg("Google Calendar connected and synced.");
      }
    } catch (err) {
      setGcalMsg(err instanceof Error ? err.message : "Could not connect Google Calendar.");
    } finally {
      setGcalBusy(false);
    }
  };

  const handleSyncGcal = async () => {
    setGcalBusy(true);
    setGcalMsg(null);
    try {
      const res = await api.gcalSync();
      setGcalMsg(
        `Synced: ${res.created} added, ${res.updated} updated, ${res.deleted} removed${res.skipped ? `, ${res.skipped} unchanged` : ""}.`,
      );
      loadGcalStatus();
    } catch (err) {
      setGcalMsg(err instanceof Error ? err.message : "Sync failed.");
      loadGcalStatus();
    } finally {
      setGcalBusy(false);
    }
  };

  const handleDisconnectGcal = async () => {
    setGcalBusy(true);
    setGcalMsg(null);
    try {
      await api.gcalDisconnect(false);
      setGcal({
        connected: false,
        googleEmail: null,
        calendarId: null,
        calendarSummary: null,
        autoSync: false,
        lastSyncedAt: null,
        lastError: null,
        syncedCount: 0,
      });
      setGcalMsg("Disconnected. Existing calendar events remain untouched.");
    } catch (err) {
      setGcalMsg(err instanceof Error ? err.message : "Could not disconnect.");
    } finally {
      setGcalBusy(false);
    }
  };

  // Preferences save as soon as they change.
  const save = async (patch: Parameters<typeof api.updateSettings>[0]) => {
    setPrefsMsg(null);
    try {
      const res = await api.updateSettings(patch);
      onUserUpdated(res.user);
      return true;
    } catch (err) {
      setPrefsMsg(err instanceof Error ? err.message : "That change was not saved. Try again.");
      return false;
    }
  };

  const saveBudget = async () => {
    const text = budgetText.trim();
    const amount = Number(text);
    if (text !== "" && (!Number.isFinite(amount) || amount < 0)) {
      setPrefsMsg("Enter the budget as a number, like 150.");
      return;
    }
    if (await save({ monthlyBudget: text === "" ? null : amount })) setOpen(null);
  };

  const reminderMinutes = user.reminderHour * 60 + user.reminderMinute;

  const saveReminderTime = async (next: number) => {
    if (await save({ reminderHour: Math.floor(next / 60), reminderMinute: next % 60 })) setOpen(null);
  };

  const addChannel = async () => {
    setChStatus(null);
    try {
      const config: Record<string, string> = {};
      const secrets: Record<string, string> = {};
      if (chType === "telegram") {
        config.chatId = chField1.trim();
        secrets.botToken = chSecret1.trim();
      } else if (chType === "email") {
        if (emailMode === "custom") {
          config.mode = "custom";
          config.fromEmail = chFrom.trim();
          config.toEmail = chField1.trim();
          secrets.apiKey = chSecret1.trim();
        }
      } else {
        secrets.webhookUrl = chSecret1.trim();
      }
      const res = await api.createChannel({
        type: chType,
        label: chLabel.trim() || TYPE_LABEL.get(chType)!,
        config,
        secrets,
      });
      setChannels((prev) => [res.channel, ...prev]);
      setChLabel("");
      setChField1("");
      setChSecret1("");
      setChFrom("");
      setOpen(null);
      setChStatus("Channel added.");
    } catch (err) {
      setChStatus(err instanceof Error ? err.message : "Failed to add channel.");
    }
  };

  const handleCopyIcs = async () => {
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(icsUrl);
        setCopiedIcs(true);
        setTimeout(() => setCopiedIcs(false), 2000);
      }
    } catch {
      // ignore
    }
  };

  const handleRegenIcs = async () => {
    const res = await api.updateSettings({ regenerateIcsToken: true });
    onUserUpdated(res.user);
  };

  const handleImport = async () => {
    setImportMsg(null);
    try {
      const parsed = JSON.parse(importJson);
      const list = Array.isArray(parsed) ? parsed : parsed?.subscriptions;
      if (!Array.isArray(list)) {
        setImportMsg("Expected a JSON array or { subscriptions: [...] }.");
        return;
      }
      const res = await api.importSubscriptions(list, parsed?.members);
      setImportMsg(`Imported ${res.imported}${res.skipped.length ? `, skipped ${res.skipped.length}` : ""}.`);
      setImportJson("");
      await onDataImported();
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : "Invalid JSON.");
    }
  };

  const removeChannel = async (id: string) => {
    try {
      await api.deleteChannel(id);
      setChannels((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      setChStatus(err instanceof Error ? err.message : "Could not remove the channel.");
    }
  };

  const testChannel = async (ch: NotificationChannel) => {
    setChStatus(`Sending a test to ${ch.label}...`);
    const target =
      ch.type === "email" ? (ch.config.mode === "custom" && ch.config.toEmail) || user.email : ch.label;
    try {
      await api.testChannel(ch.id);
      setTestResult({ ok: true, detail: ch.type === "email" ? `Check the inbox for ${target}.` : `Check ${target}.` });
    } catch (err) {
      setTestResult({ ok: false, detail: err instanceof Error ? err.message : "The test did not go through." });
    } finally {
      setChStatus(null);
    }
  };

  const switchChannel = async (ch: NotificationChannel, enabled: boolean) => {
    const apply = (value: boolean) =>
      setChannels((prev) => prev.map((x) => (x.id === ch.id ? { ...x, enabled: value } : x)));
    apply(enabled);
    try {
      await api.toggleChannel(ch.id, enabled);
    } catch (err) {
      apply(!enabled);
      setChStatus(err instanceof Error ? err.message : "Could not update the channel.");
    }
  };

  const builtInEmail = channels.find((ch) => ch.type === "email" && ch.config.mode !== "custom");
  const addingBuiltIn = chType === "email" && emailMode === "builtin";

  return (
    <View style={styles.page}>
      <View style={styles.profile}>
        {user.avatarUrl ? (
          <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarBlank]}>
            <Text style={styles.avatarText}>{(user.name[0] ?? user.email[0] ?? "U").toUpperCase()}</Text>
          </View>
        )}
        <Text style={styles.name} numberOfLines={1}>
          {user.name}
        </Text>
        <Text style={styles.email} numberOfLines={1}>
          {user.email}
        </Text>
      </View>

      <AppearanceSection />

      <View style={styles.section}>
        <SectionTitle>Money</SectionTitle>
        <Row
          label="Currency"
          value={SUPPORTED_CURRENCIES.find((c) => c.code === user.baseCurrency)?.name ?? user.baseCurrency}
          open={open === "currency"}
          onPress={() => toggle("currency")}
        >
          <Choices options={CURRENCY_OPTIONS} value={user.baseCurrency} onChange={(baseCurrency) => save({ baseCurrency })} />
        </Row>
        <Row
          label="Monthly budget"
          value={user.monthlyBudget ? formatMoney(user.monthlyBudget, user.baseCurrency, { compact: true }) : "None"}
          open={open === "budget"}
          onPress={() => toggle("budget")}
          last
        >
          <View style={styles.inline}>
            <Field
              value={budgetText}
              onChangeText={setBudgetText}
              onSubmitEditing={saveBudget}
              placeholder="No budget"
              keyboardType="decimal-pad"
              accessibilityLabel="Monthly budget"
              style={{ flex: 1 }}
            />
            <PrimaryButton label="Set" onPress={saveBudget} style={styles.inlineButton} />
          </View>
        </Row>
      </View>

      <View style={styles.section}>
        <SectionTitle>Reminders</SectionTitle>
        <Row
          label={notifCaps.label}
          detail={
            deviceNotif.permission === "denied"
              ? notifCaps.platform === "web"
                ? "Blocked. Allow notifications for this site in your browser settings."
                : "Blocked. Allow notifications for Flipdue in your system settings."
              : deviceNotif.enabled && notifCaps.schedulesOffline
                ? `${deviceNotif.scheduledCount} alerts scheduled, works offline`
                : notifCaps.description
          }
          right={
            notifCaps.supported ? (
              <Toggle
                label={`Alerts on ${notifCaps.label.toLowerCase()}`}
                value={deviceNotif.enabled}
                onChange={(value) => {
                  if (!deviceNotifBusy) handleToggleDeviceNotif(value);
                }}
              />
            ) : undefined
          }
        >
          {deviceNotif.enabled || deviceNotifMsg ? (
            <>
              {deviceNotif.enabled ? (
                <View style={styles.actions}>
                  <TextAction label="Send a test" onPress={handleTestDeviceNotif} />
                </View>
              ) : null}
              {deviceNotifMsg ? <Text style={styles.status}>{deviceNotifMsg}</Text> : null}
            </>
          ) : null}
        </Row>
        <Row label="Send at" value={clock(reminderMinutes)} open={open === "time"} onPress={() => toggle("time")}>
          {/* Mounted only while open, so it starts from the current time. */}
          {open === "time" ? <TimePicker minutes={reminderMinutes} onSet={saveReminderTime} /> : null}
        </Row>
        <Row label="Timezone" detail="Follows this device" value={user.timezone.split("/").pop()!.replace(/_/g, " ")} />
        {channels.map((ch) => (
          <Row
            key={ch.id}
            label={ch.label}
            detail={
              ch.lastError
                ? `${TYPE_LABEL.get(ch.type)}. Last message failed.`
                : ch.type === "email"
                  ? ch.config.mode === "custom"
                    ? `Your Resend, to ${ch.config.toEmail || user.email}`
                    : `Built-in, to ${user.email}`
                  : TYPE_LABEL.get(ch.type)
            }
            right={<Toggle label={ch.label} value={ch.enabled} onChange={(value) => switchChannel(ch, value)} />}
          >
            <View style={styles.actions}>
              <TextAction label="Send a test" onPress={() => testChannel(ch)} />
              <ConfirmText label="Remove" confirmLabel="Tap again to remove" onConfirm={() => removeChannel(ch.id)} />
            </View>
          </Row>
        ))}
        <Row
          label={channels.length ? "Add another channel" : "Add a channel"}
          detail={channels.length ? undefined : "Get reminders on Telegram, Discord, email or a webhook"}
          open={open === "channel"}
          onPress={() => toggle("channel")}
          last
        >
          <Choices options={CHANNEL_TYPES} value={chType} onChange={setChType} />
          {chType === "email" ? (
            <Choices
              options={[
                { value: "builtin", label: "Built-in" },
                { value: "custom", label: "Custom" },
              ]}
              value={emailMode}
              onChange={setEmailMode}
            />
          ) : null}
          {addingBuiltIn ? (
            <Text style={styles.status}>
              {builtInEmail ? "Already added. Use its switch above." : `Flipdue sends reminders to ${user.email}.`}
            </Text>
          ) : (
            <>
              {chType === "telegram" ? (
                <Field value={chField1} onChangeText={setChField1} placeholder="Chat ID" autoCapitalize="none" />
              ) : null}
              <Field
                value={chSecret1}
                onChangeText={setChSecret1}
                placeholder={
                  chType === "telegram" ? "Bot token" : chType === "email" ? "Resend API key" : "Webhook URL"
                }
                secureTextEntry={chType === "telegram" || chType === "email"}
                autoCapitalize="none"
              />
              {chType === "email" ? (
                <>
                  <Field
                    value={chFrom}
                    onChangeText={setChFrom}
                    placeholder="Send from (your verified address)"
                    autoCapitalize="none"
                  />
                  <Field
                    value={chField1}
                    onChangeText={setChField1}
                    placeholder="Send to (empty for your account email)"
                    autoCapitalize="none"
                  />
                </>
              ) : null}
              <Field value={chLabel} onChangeText={setChLabel} placeholder="Name (optional)" />
            </>
          )}
          {addingBuiltIn && builtInEmail ? null : (
            <PrimaryButton label={`Add ${TYPE_LABEL.get(chType)}`} onPress={addChannel} />
          )}
        </Row>
        <TestResultPopup result={testResult} onClose={() => setTestResult(null)} />
        {chStatus ? <Text style={styles.status}>{chStatus}</Text> : null}
        {prefsMsg ? <Text style={[styles.status, { color: colors.dangerRed }]}>{prefsMsg}</Text> : null}
      </View>

      {radar.supported ? (
        <View style={styles.section}>
          <RadarSetup radar={radar} />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle>Calendar</SectionTitle>
        <Row
          label="Google Calendar"
          detail={
            gcal?.connected
              ? gcal.autoSync
                ? `${gcal.syncedCount} renewals in ${gcal.calendarSummary || "Flipdue Renewals"}`
                : "Connected, automatic sync is off"
              : "Put every renewal on its own calendar"
          }
          right={
            gcal?.connected ? (
              <Toggle
                label="Sync to Google Calendar automatically"
                value={gcal.autoSync}
                onChange={async (value) => {
                  setGcal((prev) => (prev ? { ...prev, autoSync: value } : prev));
                  try {
                    await api.gcalSetAutoSync(value);
                  } catch {
                    loadGcalStatus();
                  }
                }}
              />
            ) : (
              <PillButton label={gcalBusy ? "Connecting" : "Connect"} onPress={handleConnectGcal} />
            )
          }
        >
          {gcal?.connected || gcalMsg ? (
            <>
              {gcal?.connected ? (
                <View style={styles.actions}>
                  <TextAction label={gcalBusy ? "Syncing..." : "Sync now"} onPress={gcalBusy ? () => {} : handleSyncGcal} />
                  <ConfirmText
                    label="Disconnect"
                    confirmLabel="Tap again to disconnect"
                    onConfirm={handleDisconnectGcal}
                  />
                </View>
              ) : null}
              {gcalMsg || gcal?.lastError ? <Text style={styles.status}>{gcalMsg ?? gcal?.lastError}</Text> : null}
            </>
          ) : null}
        </Row>
        <Row
          label="Calendar link"
          detail="Copy into Google Calendar, Apple Calendar, or Outlook"
          open={open === "feed"}
          onPress={() => toggle("feed")}
          last
        >
          <Field value={icsUrl} editable={false} selectTextOnFocus accessibilityLabel="Calendar link" style={styles.code} />
          <View style={styles.actions}>
            <TextAction label={copiedIcs ? "Copied" : "Copy link"} onPress={handleCopyIcs} />
            <TextAction label="Open in Google" onPress={() => Linking.openURL(googleSubscribeUrl)} />
            <ConfirmText label="Replace link" confirmLabel="Old link will stop working" onConfirm={handleRegenIcs} />
          </View>
        </Row>
      </View>

      <View style={styles.section}>
        <SectionTitle note={String(subscriptionCount)}>Your subscriptions</SectionTitle>
        <Row
          label="Export"
          right={
            <View style={{ flexDirection: "row", gap: 7 }}>
              <PillButton label="CSV" onPress={() => Linking.openURL(api.exportUrl("csv"))} accessibilityLabel="Export as CSV" />
              <PillButton label="JSON" onPress={() => Linking.openURL(api.exportUrl("json"))} accessibilityLabel="Export as JSON" />
            </View>
          }
        />
        <Row label="Import" open={open === "import"} onPress={() => toggle("import")} last>
          <Field
            value={importJson}
            onChangeText={setImportJson}
            placeholder="Paste a JSON export"
            multiline
            style={[styles.code, { minHeight: 96, textAlignVertical: "top" }]}
          />
          <PrimaryButton label="Import" onPress={handleImport} disabled={!importJson.trim()} />
          {importMsg ? <Text style={styles.status}>{importMsg}</Text> : null}
        </Row>
      </View>

      {nativeApp ? (
        <View style={styles.section}>
          <SectionTitle note={`v${appVersion}`}>Updates</SectionTitle>
          <Row
            label="Check for updates"
            detail={
              selfUpdate
                ? "Automatically notify when a new Flipdue release is ready"
                : `Installed version ${appVersion}`
            }
            right={
              <Toggle
                label="Check for updates"
                value={autoCheckUpdates}
                onChange={(val) => void handleToggleAutoUpdates(val)}
              />
            }
            last={!selfUpdate && !updateMsg && !availableUpdate}
          >
            {selfUpdate ? (
              <View style={styles.actions}>
                {availableUpdate ? (
                  <TextAction
                    label={updateBusy ? "Downloading..." : `Update to ${availableUpdate.version}`}
                    onPress={updateBusy ? () => {} : () => void handleInstallAvailableUpdate()}
                  />
                ) : (
                  <TextAction
                    label={updateBusy ? "Checking..." : "Check now"}
                    onPress={updateBusy ? () => {} : () => void handleManualUpdateCheck()}
                  />
                )}
              </View>
            ) : null}
            {updateMsg ? <Text style={styles.status}>{updateMsg}</Text> : null}
          </Row>
        </View>
      ) : null}

      <View style={styles.signOut}>
        <ConfirmText label="Sign out" confirmLabel="Tap again to sign out" onConfirm={onLogout} />
      </View>
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    page: { width: "100%" },
    profile: { alignItems: "center" },
    avatar: { width: 72, height: 72, borderRadius: 36 },
    avatarBlank: { alignItems: "center", justifyContent: "center", backgroundColor: COLORS.todayBg },
    avatarText: { fontSize: 28, fontWeight: "500", color: COLORS.todayText },
    name: { marginTop: 12, fontSize: 22, fontWeight: "600", letterSpacing: -0.5, color: COLORS.text },
    email: { marginTop: 2, fontSize: 14.5, color: COLORS.textSecondary },
    section: { marginTop: 40, gap: 4 },
    inline: { flexDirection: "row", gap: 8 },
    inlineButton: { height: 44, borderRadius: 12 },
    actions: { flexDirection: "row", flexWrap: "wrap", gap: 20 },
    status: { fontSize: 13.5, lineHeight: 19, color: COLORS.textSecondary },
    code: { fontSize: 13, color: COLORS.textSecondary },
    signOut: { marginTop: 36, alignItems: "center" },
  });
