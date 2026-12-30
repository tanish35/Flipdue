import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import {
  addDays,
  currentTimeInTimezone,
  diffDays,
  formatLongDay,
  formatMoney,
  parseDate,
  type Subscription,
  type UserProfile,
} from "@cadence/shared";
import { api } from "./api";
import { isTauriEnvironment } from "./storage";
import { subscribeThisBrowser, thisBrowserChannel, unsubscribeThisBrowser, webPushSupported } from "./webPush";

const ENABLED_KEY = "flipdue_device_notifications_enabled";
const FIRED_LOG_KEY = "flipdue_device_notifications_fired_v1";
const ANDROID_CHANNEL_ID = "flipdue-reminders";
const MAX_SCHEDULED = 58; // Safely under iOS 64 local notification limit

export type NotificationPlatform = "android" | "ios" | "desktop" | "web";
export type NotificationPermissionState = "granted" | "denied" | "prompt" | "unsupported";

export interface NotificationCapabilities {
  supported: boolean;
  platform: NotificationPlatform;
  label: string;
  description: string;
  schedulesOffline: boolean;
}

export interface DeviceNotificationState {
  enabled: boolean;
  permission: NotificationPermissionState;
  scheduledCount: number;
  lastError: string | null;
}

interface PlannedAlert {
  key: string; // stable dedupe ID
  kind: "renewal" | "cancel";
  date: string; // YYYY-MM-DD (local user timezone)
  eventDate: string; // renewal or cancellation date
  daysBefore: number;
  title: string;
  body: string;
  subscriptionId: string;
}

type ExpoNotificationsModule = typeof import("expo-notifications");

function getExpoNotifications(): ExpoNotificationsModule | null {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return null;
  try {
    // Loaded dynamically so web & Tauri bundles never touch native notification APIs
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-notifications") as ExpoNotificationsModule;
  } catch {
    return null;
  }
}

function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const tauri = typeof window !== "undefined" ? (window as any).__TAURI__ : null;
  const invoke = tauri?.core?.invoke ?? tauri?.invoke;
  if (typeof invoke !== "function") {
    return Promise.reject(new Error("Desktop notification bridge is unavailable."));
  }
  // Tauri rejects with the command's error string; callers expect an Error.
  return (invoke(cmd, args) as Promise<T>).catch((err) => {
    throw err instanceof Error ? err : new Error(String(err));
  });
}

export function getNotificationCapabilities(): NotificationCapabilities {
  if (Platform.OS === "android") {
    return {
      supported: true,
      platform: "android",
      label: "This phone",
      description: "Lock-screen alerts scheduled on Android — works even offline",
      schedulesOffline: true,
    };
  }
  if (Platform.OS === "ios") {
    return {
      supported: true,
      platform: "ios",
      label: "This iPhone",
      description: "Lock-screen alerts scheduled on device — works even offline",
      schedulesOffline: true,
    };
  }
  if (isTauriEnvironment()) {
    return {
      supported: true,
      platform: "desktop",
      label: "This computer",
      description: "Native desktop alerts while Flipdue is open (and on launch if missed)",
      schedulesOffline: false,
    };
  }
  const supported = webPushSupported();
  return {
    supported,
    platform: "web",
    label: "This browser",
    description: supported
      ? "Reminders arrive even when Flipdue is closed"
      : "This browser can't receive notifications. On iPhone, add Flipdue to your Home Screen first.",
    schedulesOffline: false,
  };
}

let mobileHandlerConfigured = false;
export async function configureMobileNotifications(): Promise<void> {
  const Notifications = getExpoNotifications();
  if (!Notifications || mobileHandlerConfigured) return;
  mobileHandlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "Renewal & Cancel Reminders",
      description: "Alerts before subscriptions renew or cancellation deadlines arrive",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 220, 120, 220],
      lightColor: "#34D399",
      sound: "default",
    }).catch(() => undefined);
  }
}

async function readStorage(key: string): Promise<string | null> {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      return window.localStorage.getItem(key);
    }
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

async function writeStorage(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.localStorage.setItem(key, value);
      return;
    }
    await AsyncStorage.setItem(key, value);
  } catch {
    // ignore storage failures
  }
}

export async function isDeviceNotificationsEnabled(): Promise<boolean> {
  return (await readStorage(ENABLED_KEY)) === "1";
}

async function setDeviceNotificationsEnabled(enabled: boolean): Promise<void> {
  await writeStorage(ENABLED_KEY, enabled ? "1" : "0");
}

async function readFiredLog(): Promise<Record<string, string>> {
  const raw = await readStorage(FIRED_LOG_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function writeFiredLog(log: Record<string, string>): Promise<void> {
  // Prune entries older than 60 entries to keep storage tiny
  const entries = Object.entries(log);
  const trimmed = entries.length > 180 ? Object.fromEntries(entries.slice(-180)) : log;
  await writeStorage(FIRED_LOG_KEY, JSON.stringify(trimmed));
}

export async function getPermissionState(): Promise<NotificationPermissionState> {
  const caps = getNotificationCapabilities();
  if (!caps.supported) return "unsupported";

  if (caps.platform === "android" || caps.platform === "ios") {
    const Notifications = getExpoNotifications();
    if (!Notifications) return "unsupported";
    try {
      const res = await Notifications.getPermissionsAsync();
      if (res.granted || res.status === "granted") return "granted";
      if (res.status === "denied" && !res.canAskAgain) return "denied";
      return "prompt";
    } catch {
      return "unsupported";
    }
  }

  if (caps.platform === "desktop") {
    try {
      const state = await tauriInvoke<string>("notification_permission_state");
      if (state === "granted" || state === "denied") return state;
      return "prompt";
    } catch {
      return "unsupported";
    }
  }

  const WebNotification = (window as any).Notification;
  if (!WebNotification) return "unsupported";
  if (WebNotification.permission === "granted") return "granted";
  if (WebNotification.permission === "denied") return "denied";
  return "prompt";
}

export async function requestPermission(): Promise<NotificationPermissionState> {
  const caps = getNotificationCapabilities();
  if (!caps.supported) return "unsupported";

  if (caps.platform === "android" || caps.platform === "ios") {
    const Notifications = getExpoNotifications();
    if (!Notifications) return "unsupported";
    await configureMobileNotifications();
    const res = await Notifications.requestPermissionsAsync();
    if (res.granted || res.status === "granted") return "granted";
    return res.canAskAgain ? "prompt" : "denied";
  }

  if (caps.platform === "desktop") {
    const state = await tauriInvoke<string>("request_notification_permission");
    if (state === "granted" || state === "denied") return state;
    return "prompt";
  }

  const WebNotification = (window as any).Notification;
  if (!WebNotification) return "unsupported";
  const result = await WebNotification.requestPermission();
  if (result === "granted") return "granted";
  if (result === "denied") return "denied";
  return "prompt";
}

function whenText(daysBefore: number): string {
  if (daysBefore === 0) return "today";
  if (daysBefore === 1) return "tomorrow";
  return `in ${daysBefore} days`;
}

/** Build the ordered list of renewal & cancellation alerts for the next 45 days. */
export function buildPlannedAlerts(
  subscriptions: Subscription[],
  today: string,
  horizonDays = 45,
  /** Days since each subscription's app was opened, for those gone quiet. */
  idle: Record<string, number> = {},
): PlannedAlert[] {
  const alerts: PlannedAlert[] = [];

  for (const sub of subscriptions) {
    if (sub.status !== "active" && sub.status !== "trial") continue;
    const price = formatMoney(sub.price, sub.currency);

    // Renewal reminders (both `reminderDaysBefore` and day-of)
    const renewalDays = new Set<number>([0, Math.max(0, sub.reminderDaysBefore)]);
    for (const daysBefore of renewalDays) {
      const alertDate = addDays(sub.nextRenewalDate, -daysBefore);
      const delta = diffDays(today, alertDate);
      if (delta < 0 || delta > horizonDays) continue;
      alerts.push({
        key: `renewal:${sub.id}:${sub.nextRenewalDate}:${daysBefore}`,
        kind: "renewal",
        date: alertDate,
        eventDate: sub.nextRenewalDate,
        daysBefore,
        title: `${sub.name} ${sub.status === "trial" ? "free trial ends" : "renews"} ${whenText(daysBefore)}`,
        body: `${price} on ${formatLongDay(sub.nextRenewalDate)}${sub.paymentMethod ? ` · ${sub.paymentMethod}` : ""}${
          idle[sub.id] ? `. Not opened in ${idle[sub.id]} days, still want it?` : ""
        }`,
        subscriptionId: sub.id,
      });
    }

    // Cancellation reminders (both `cancellationDaysBefore` and cancel-by date)
    if (sub.cancellationDate) {
      const cancelDays = new Set<number>([0, Math.max(0, sub.cancellationDaysBefore)]);
      for (const daysBefore of cancelDays) {
        const alertDate = addDays(sub.cancellationDate, -daysBefore);
        const delta = diffDays(today, alertDate);
        if (delta < 0 || delta > horizonDays) continue;
        alerts.push({
          key: `cancel:${sub.id}:${sub.cancellationDate}:${daysBefore}`,
          kind: "cancel",
          date: alertDate,
          eventDate: sub.cancellationDate,
          daysBefore,
          title:
            daysBefore === 0
              ? `Cancel ${sub.name} today`
              : `Cancel ${sub.name} ${whenText(daysBefore)}`,
          body: `Cancel by ${formatLongDay(sub.cancellationDate)} to avoid the ${price} renewal on ${formatLongDay(sub.nextRenewalDate)}.`,
          subscriptionId: sub.id,
        });
      }
    }
  }

  return alerts.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.kind === "cancel" ? -1 : 1) - (b.kind === "cancel" ? -1 : 1) ||
      a.title.localeCompare(b.title),
  );
}

function alertDateToLocalTimestamp(dateStr: string, hour: number, minute: number): Date {
  const { year, month, day } = parseDate(dateStr);
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

async function showImmediateNotification(title: string, body: string): Promise<void> {
  const caps = getNotificationCapabilities();
  if (caps.platform === "android" || caps.platform === "ios") {
    const Notifications = getExpoNotifications();
    if (!Notifications) throw new Error("Notifications module unavailable.");
    await configureMobileNotifications();
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: "default",
        ...(Platform.OS === "android" ? { channelId: ANDROID_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
    return;
  }

  if (caps.platform === "desktop") {
    await tauriInvoke<void>("send_desktop_notification", { title, body });
    return;
  }

  throw new Error("Notifications are not supported on this device.");
}

export async function getDeviceNotificationState(): Promise<DeviceNotificationState> {
  const [enabled, permission] = await Promise.all([isDeviceNotificationsEnabled(), getPermissionState()]);
  let scheduledCount = 0;

  if (getNotificationCapabilities().platform === "web") {
    const channel = permission === "granted" ? await thisBrowserChannel() : null;
    return { enabled: Boolean(channel?.enabled), permission, scheduledCount, lastError: null };
  }

  if (enabled && permission === "granted" && (Platform.OS === "android" || Platform.OS === "ios")) {
    const Notifications = getExpoNotifications();
    if (Notifications) {
      try {
        const list = await Notifications.getAllScheduledNotificationsAsync();
        scheduledCount = list.length;
      } catch {
        scheduledCount = 0;
      }
    }
  }

  return { enabled: enabled && permission === "granted", permission, scheduledCount, lastError: null };
}

export async function sendTestDeviceNotification(): Promise<void> {
  const perm = await requestPermission();
  if (perm !== "granted") {
    throw new Error(
      perm === "denied"
        ? "Notifications are blocked. Enable them in system settings."
        : "Allow notifications to send a test alert.",
    );
  }
  if (getNotificationCapabilities().platform === "web") {
    const channel = await thisBrowserChannel();
    if (!channel) throw new Error("Turn notifications on first.");
    await api.testChannel(channel.id);
    return;
  }
  await showImmediateNotification(
    "Flipdue test alert",
    "If you can see this, alerts work on this device.",
  );
}

export async function disableDeviceNotifications(): Promise<void> {
  if (getNotificationCapabilities().platform === "web") return unsubscribeThisBrowser();
  await setDeviceNotificationsEnabled(false);
  const Notifications = getExpoNotifications();
  if (Notifications) {
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
  }
}

/** Stops this device showing the account's reminders, for sign-out. */
export async function clearScheduledDeviceNotifications(): Promise<void> {
  if (getNotificationCapabilities().platform === "web" && webPushSupported()) {
    await unsubscribeThisBrowser().catch(() => undefined);
  }
  await getExpoNotifications()
    ?.cancelAllScheduledNotificationsAsync()
    .catch(() => undefined);
}

let syncing: Promise<unknown> = Promise.resolve();

/** Runs one sync at a time, so overlapping calls cannot show an alert twice. */
export function syncDeviceNotifications(
  ...args: Parameters<typeof runSync>
): ReturnType<typeof runSync> {
  const next = syncing.then(() => runSync(...args));
  syncing = next.catch(() => undefined);
  return next;
}

async function runSync(
  subscriptions: Subscription[],
  user: Pick<UserProfile, "reminderHour" | "reminderMinute" | "timezone">,
  today: string,
  idle: Record<string, number> = {},
): Promise<{ scheduled: number; delivered: number }> {
  const caps = getNotificationCapabilities();
  if (!caps.supported || caps.platform === "web") return { scheduled: 0, delivered: 0 };

  const enabled = await isDeviceNotificationsEnabled();
  if (!enabled) return { scheduled: 0, delivered: 0 };

  const permission = await getPermissionState();
  if (permission !== "granted") return { scheduled: 0, delivered: 0 };

  const alerts = buildPlannedAlerts(subscriptions, today, undefined, idle);

  // Mobile (Android APK & iOS): reschedule native OS alarms for offline lock-screen alerts
  if (caps.platform === "android" || caps.platform === "ios") {
    const Notifications = getExpoNotifications();
    if (!Notifications) return { scheduled: 0, delivered: 0 };
    await configureMobileNotifications();
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);

    const nowMs = Date.now();
    let scheduled = 0;
    for (const alert of alerts) {
      if (scheduled >= MAX_SCHEDULED) break;
      const fireAt = alertDateToLocalTimestamp(alert.date, user.reminderHour, user.reminderMinute);
      if (fireAt.getTime() <= nowMs + 5_000) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: alert.key,
        content: {
          title: alert.title,
          body: alert.body,
          sound: "default",
          data: { subscriptionId: alert.subscriptionId, kind: alert.kind },
          ...(Platform.OS === "android" ? { channelId: ANDROID_CHANNEL_ID } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fireAt,
        },
      }).catch(() => undefined);
      scheduled += 1;
    }
    return { scheduled, delivered: 0 };
  }

  // Desktop (macOS/Windows Tauri) & Web: deliver any due alerts for today once the reminder time arrives
  const localNow = currentTimeInTimezone(user.timezone || "UTC");
  const nowMinutes = localNow.hour * 60 + localNow.minute;
  const targetMinutes = user.reminderHour * 60 + user.reminderMinute;
  if (nowMinutes < targetMinutes) {
    return { scheduled: alerts.length, delivered: 0 };
  }

  const firedLog = await readFiredLog();
  let delivered = 0;
  for (const alert of alerts) {
    if (alert.date !== localNow.date) continue;
    if (firedLog[alert.key]) continue;
    try {
      await showImmediateNotification(alert.title, alert.body);
      firedLog[alert.key] = new Date().toISOString();
      delivered += 1;
    } catch {
      // Stop on OS error so we don't spam errors
      break;
    }
  }
  if (delivered > 0) await writeFiredLog(firedLog);
  return { scheduled: alerts.length, delivered };
}

export async function enableDeviceNotifications(
  subscriptions: Subscription[],
  user: Pick<UserProfile, "reminderHour" | "reminderMinute" | "timezone">,
  today: string,
): Promise<DeviceNotificationState> {
  const permission = await requestPermission();
  if (permission !== "granted") {
    await setDeviceNotificationsEnabled(false);
    return {
      enabled: false,
      permission,
      scheduledCount: 0,
      lastError:
        permission === "denied"
          ? "Blocked by the system. Turn on notifications for Flipdue in system settings."
          : "Notification permission was not granted.",
    };
  }

  if (getNotificationCapabilities().platform === "web") {
    await subscribeThisBrowser();
    return { enabled: true, permission: "granted", scheduledCount: 0, lastError: null };
  }

  await setDeviceNotificationsEnabled(true);
  const { scheduled } = await syncDeviceNotifications(subscriptions, user, today);
  return { enabled: true, permission: "granted", scheduledCount: scheduled, lastError: null };
}
