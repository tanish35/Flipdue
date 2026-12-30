import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import {
  APP_PACKAGES,
  findTracked,
  type AppUsage,
  type CatalogService,
  type ScanService,
  type Subscription,
} from "@cadence/shared";

interface ScanModule {
  installedPackages(names: string[]): string[];
  takeSharedImage(): string | null;
  readText(uri: string): Promise<string[]>;
  hasUsageAccess(): boolean;
  openUsageAccess(): void;
  usage(names: string[], days: number): AppUsage[];
  hasNotificationAccess(): boolean;
  openNotificationAccess(): void;
  openAppSettings(): void;
  setAlertsEnabled(enabled: boolean): void;
  takeAlerts(): string;
  addListener(event: "onShare", listener: (payload: { uri: string }) => void): { remove: () => void };
}

const native = Platform.OS === "android" ? requireOptionalNativeModule<ScanModule>("FlipdueScan") : null;

export const canScan = native !== null;

/** Payment alerts need the notification listener, which only the Android app has. */
export const canRadar = typeof native?.takeAlerts === "function";
export const hasNotificationAccess = () => native?.hasNotificationAccess() ?? false;
export const openNotificationAccess = () => native?.openNotificationAccess();
export const openAppSettings = () => native?.openAppSettings();
export const setAlertsEnabled = (enabled: boolean) => native?.setAlertsEnabled(enabled);
export const takeAlerts = (): Array<{ text: string; at: number }> => JSON.parse(native?.takeAlerts() ?? "[]");

/** Calls back for each screenshot shared into the app, including the one that opened it. */
export function onSharedImage(listener: (uri: string) => void): () => void {
  if (!native) return () => undefined;
  const waiting = native.takeSharedImage();
  if (waiting) listener(waiting);
  const subscription = native.addListener("onShare", ({ uri }) => listener(uri));
  return () => subscription.remove();
}

export const readText = (uri: string) => native!.readText(uri);

/** Catalog slugs of the subscription apps on this phone. */
export function installedServices(): string[] {
  if (!native) return [];
  const present = new Set(native.installedPackages(Object.values(APP_PACKAGES).flat()));
  return Object.keys(APP_PACKAGES).filter((slug) => APP_PACKAGES[slug]!.some((name) => present.has(name)));
}

export const isTracked = (service: CatalogService, subscriptions: Subscription[]) =>
  findTracked(service, subscriptions) !== null;

export const hasUsageAccess = () => native?.hasUsageAccess() ?? false;
export const openUsageAccess = () => native?.openUsageAccess();
export const appUsage = (days: number) => native?.usage(Object.values(APP_PACKAGES).flat(), days) ?? [];

export const toScanService = (service: CatalogService): ScanService => ({
  slug: service.slug,
  name: service.name,
  plans: service.plans.flatMap((plan) =>
    plan.prices.map((p) => ({ amount: p.amount, currency: p.currency, cycle: plan.billingCycle })),
  ),
});

const OFFERED_KEY = "flipdue_apps_offered";

/** The unprompted suggestion happens once per phone. */
export async function shouldOfferApps(): Promise<boolean> {
  return canScan && (await AsyncStorage.getItem(OFFERED_KEY)) === null;
}

export const markAppsOffered = () => AsyncStorage.setItem(OFFERED_KEY, "1");
