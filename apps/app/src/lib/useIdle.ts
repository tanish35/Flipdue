import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  IDLE_AFTER_DAYS,
  SERVICE_PRESETS,
  USAGE_WINDOW_DAYS,
  addDays,
  findTracked,
  idleDays,
  APP_PACKAGES,
  type AppUsage,
  type Subscription,
} from "@cadence/shared";
import { api } from "./api";
import { appUsage, canScan, hasUsageAccess, openUsageAccess } from "./scan";

export interface IdleSubscription {
  subscription: Subscription;
  days: number;
}

const KEPT_KEY = "flipdue_idle_kept";
const DECLINED_KEY = "flipdue_usage_declined";

/** Subscriptions whose app has not been opened for a while. */
export function useIdle(subscriptions: Subscription[], today: string) {
  const [services, setServices] = useState<Array<{ slug: string; name: string; iconKey: string }>>([]);
  const [usage, setUsage] = useState<AppUsage[]>([]);
  const [allowed, setAllowed] = useState(false);
  const [declined, setDeclined] = useState(true);
  /** Subscription id to the date the question may be asked again. */
  const [kept, setKept] = useState<Record<string, string>>({});

  const refresh = useCallback(() => {
    if (!canScan) return;
    setAllowed(hasUsageAccess());
    setUsage(appUsage(USAGE_WINDOW_DAYS));
  }, []);

  useEffect(() => {
    if (!canScan) return;
    refresh();
    // Coming back from system settings is when access changes.
    const listener = AppState.addEventListener("change", (state) => state === "active" && refresh());
    AsyncStorage.getItem(KEPT_KEY).then((raw) => raw && setKept(JSON.parse(raw))).catch(() => undefined);
    AsyncStorage.getItem(DECLINED_KEY).then((raw) => setDeclined(raw === "1")).catch(() => undefined);
    api
      .getCatalog()
      .then((res) => setServices(res.services))
      // Offline: the built-in services still cover the common ones.
      .catch(() => setServices(SERVICE_PRESETS.map((p) => ({ slug: p.key, name: p.name, iconKey: p.key }))));
    return () => listener.remove();
  }, [refresh]);

  const matched = useMemo(
    () =>
      services.flatMap((service) => {
        if (!APP_PACKAGES[service.slug]) return [];
        const subscription = findTracked(service, subscriptions);
        const live = subscription?.status === "active" || subscription?.status === "trial";
        return live ? [{ slug: service.slug, subscription: subscription! }] : [];
      }),
    [services, subscriptions],
  );

  const idle = useMemo<IdleSubscription[]>(() => {
    if (!allowed) return [];
    const now = Date.now();
    return matched.flatMap(({ slug, subscription }) => {
      const days = idleDays(slug, usage, now);
      const quiet = (kept[subscription.id] ?? "") > today || subscription.cancellationDate !== null;
      return days !== null && days >= IDLE_AFTER_DAYS && !quiet ? [{ subscription, days }] : [];
    });
  }, [allowed, matched, usage, kept, today]);

  // Worth asking only if there is something it could look at.
  const askForAccess =
    canScan && !allowed && !declined && matched.some(({ slug }) => idleDays(slug, usage, Date.now()) !== null);

  return {
    idle,
    askForAccess,
    turnOn: openUsageAccess,
    decline: () => {
      setDeclined(true);
      AsyncStorage.setItem(DECLINED_KEY, "1").catch(() => undefined);
    },
    /** Stop asking about this one for two months. */
    keep: (id: string) => {
      const next = { ...kept, [id]: addDays(today, 60) };
      setKept(next);
      AsyncStorage.setItem(KEPT_KEY, JSON.stringify(next)).catch(() => undefined);
    },
  };
}
