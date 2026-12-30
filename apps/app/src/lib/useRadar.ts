import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  SERVICE_PRESETS,
  collectAlerts,
  matchCredit,
  radarCards,
  type CatalogService,
  type Due,
  type StoredAlert,
  type Subscription,
} from "@cadence/shared";
import { api } from "./api";
import {
  canRadar,
  hasNotificationAccess,
  openNotificationAccess,
  setAlertsEnabled,
  takeAlerts,
} from "./scan";

const ALERTS_KEY = "flipdue_radar";
const ON_KEY = "flipdue_radar_on";
const PAYERS_KEY = "flipdue_payers";

/** The catalog entry, or enough of one to work offline. */
export type RadarService = Pick<CatalogService, "slug" | "name" | "iconKey"> & Partial<CatalogService>;

const readJson = async <T>(key: string, fallback: T): Promise<T> => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

/** Payment alerts read from this phone's notifications. Nothing here leaves the device. */
export function useRadar(ready: boolean, subscriptions: Subscription[], dues: Due[], today: string) {
  const [on, setOn] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [alerts, setAlerts] = useState<StoredAlert[]>([]);
  const [payers, setPayers] = useState<Record<string, string[]>>({});
  const [services, setServices] = useState<RadarService[]>([]);
  // Reads and writes of the stored list run one after another, so none overwrites another.
  const queue = useRef(Promise.resolve());

  const change = useCallback((edit: (stored: StoredAlert[]) => StoredAlert[]) => {
    queue.current = queue.current
      .then(async () => {
        const next = edit(await readJson<StoredAlert[]>(ALERTS_KEY, []));
        await AsyncStorage.setItem(ALERTS_KEY, JSON.stringify(next));
        setAlerts(next);
      })
      .catch(() => undefined);
    return queue.current;
  }, []);

  const refresh = useCallback(async () => {
    if (!canRadar) return;
    setAllowed(hasNotificationAccess());
    const enabled = (await AsyncStorage.getItem(ON_KEY)) === "1";
    setOn(enabled);
    if (enabled) await change((stored) => collectAlerts(stored, takeAlerts(), Date.now()));
  }, [change]);

  useEffect(() => {
    if (!canRadar || !ready) return;
    refresh().catch(() => undefined);
    readJson<Record<string, string[]>>(PAYERS_KEY, {}).then(setPayers);
    api
      .getCatalog({ currency: "INR" })
      .then((res) => setServices(res.services))
      .catch(() => setServices(SERVICE_PRESETS.map((p) => ({ slug: p.key, name: p.name, iconKey: p.key }))));
    // Coming back to the app is when new alerts, and new permissions, show up.
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh().catch(() => undefined);
    });
    return () => listener.remove();
  }, [ready, refresh]);

  const cards = useMemo(
    () => (on ? radarCards(alerts, subscriptions, services, today) : []),
    [on, alerts, subscriptions, services, today],
  );

  const settlements = useMemo(
    () =>
      on
        ? alerts.flatMap((alert) => {
            const matches = alert.dismissed ? [] : matchCredit(alert, dues, payers);
            return matches.length ? [{ alert, matches }] : [];
          })
        : [],
    [on, alerts, dues, payers],
  );

  return {
    supported: canRadar,
    on,
    allowed,
    cards,
    settlements,
    /** Money has arrived, so what members owe is worth fetching again. */
    hasCredits: on && alerts.some((a) => a.kind === "credit" && !a.dismissed),
    dismiss: (ids: string[]) => change((stored) => stored.map((a) => (ids.includes(a.id) ? { ...a, dismissed: true } : a))),
    learnPayer: async (memberId: string, name: string) => {
      const next = { ...payers, [memberId]: [...new Set([...(payers[memberId] ?? []), name])].slice(-5) };
      setPayers(next);
      await AsyncStorage.setItem(PAYERS_KEY, JSON.stringify(next));
    },
    turnOn: async () => {
      await AsyncStorage.setItem(ON_KEY, "1");
      setAlertsEnabled(true);
      setOn(true);
      if (!hasNotificationAccess()) openNotificationAccess();
    },
    /** Stops collecting and deletes everything collected. */
    turnOff: async () => {
      setAlertsEnabled(false);
      setOn(false);
      setPayers({});
      await queue.current;
      await AsyncStorage.multiRemove([ON_KEY, ALERTS_KEY, PAYERS_KEY]);
      setAlerts([]);
    },
  };
}

export type Radar = ReturnType<typeof useRadar>;
