import { useCallback, useEffect, useRef, useState } from "react";
import {
  findSubscriptions,
  findTracked,
  stepRenewalDate,
  type CatalogService,
  type Subscription,
  type SubscriptionInput,
} from "@cadence/shared";
import { subscriptionFor, type ImportRow, type ImportState } from "../components/ScanSheets";
import { api } from "./api";
import {
  installedServices,
  isTracked,
  markAppsOffered,
  onSharedImage,
  readText,
  shouldOfferApps,
  toScanService,
} from "./scan";

/** Suggestions from installed apps, and imports from shared screenshots. */
export function useScan({
  ready,
  subscriptions,
  setSubscriptions,
  currency,
  today,
  onUpdate,
}: {
  /** Signed in with the subscription list loaded. */
  ready: boolean;
  subscriptions: Subscription[];
  setSubscriptions: React.Dispatch<React.SetStateAction<Subscription[]>>;
  currency: string;
  today: string;
  onUpdate: (row: ImportRow) => void;
}) {
  const [suggestions, setSuggestions] = useState<CatalogService[] | null>(null);
  const [imported, setImported] = useState<ImportState | null>(null);
  // Listeners outlive renders, so they read the latest values from here.
  const latest = useRef({ subscriptions, currency, today });
  latest.current = { subscriptions, currency, today };
  const update = useRef(onUpdate);
  update.current = onUpdate;

  const catalog = useCallback(
    async () => (await api.getCatalog({ currency: latest.current.currency })).services,
    [],
  );

  const add = useCallback(
    async (input: SubscriptionInput) => {
      const { subscription } = await api.createSubscription(input);
      setSubscriptions((prev) => [...prev, subscription]);
      return subscription.id;
    },
    [setSubscriptions],
  );

  const notYetAdded = useCallback(async () => {
    const installed = new Set(installedServices());
    return (await catalog()).filter((s) => installed.has(s.slug) && !isTracked(s, latest.current.subscriptions));
  }, [catalog]);

  useEffect(() => {
    if (!ready) return;
    (async () => {
      if (!(await shouldOfferApps())) return;
      const found = await notYetAdded();
      await markAppsOffered();
      if (found.length) setSuggestions(found);
    })().catch(() => undefined);
  }, [ready, notYetAdded]);

  const inputFor = useCallback((row: ImportRow) => {
    const { found, service } = row;
    const date = found.nextRenewalDate ?? stepRenewalDate(latest.current.today, found.cycle, 1);
    return subscriptionFor(service, found.amount!, found.currency, found.cycle, date);
  }, []);

  const setRow = (slug: string, id: string | null) =>
    setImported((state) =>
      state?.status === "done"
        ? { ...state, rows: state.rows.map((r) => (r.service.slug === slug ? { ...r, id } : r)) }
        : state,
    );

  useEffect(() => {
    if (!ready) return;
    return onSharedImage(async (uri) => {
      setSuggestions(null);
      setImported({ status: "reading" });
      try {
        const [lines, services] = await Promise.all([readText(uri), catalog()]);
        const { today, currency, subscriptions } = latest.current;
        const rows: ImportRow[] = [];
        for (const found of findSubscriptions(lines, services.map(toScanService), today, currency)) {
          const service = services.find((s) => s.slug === found.slug)!;
          const row: ImportRow = { service, found, id: null, tracked: findTracked(service, subscriptions) };
          // Clear matches go straight in; the rest wait for a tap.
          if (found.confident && !row.tracked && found.amount !== null) row.id = await add(inputFor(row));
          rows.push(row);
        }
        // A lone item that is already there goes straight to its edit screen.
        if (rows.length === 1 && rows[0]!.tracked) {
          setImported(null);
          update.current(rows[0]!);
        } else {
          setImported({ status: "done", rows });
        }
      } catch (err) {
        setImported({ status: "failed", message: err instanceof Error ? err.message : "Try another screenshot." });
      }
    });
  }, [ready, add, catalog, inputFor]);

  return {
    suggestions,
    imported,
    scanAgain: () => notYetAdded().then(setSuggestions),
    addAll: async (inputs: SubscriptionInput[]) => {
      for (const input of inputs) await add(input);
    },
    addRow: async (row: ImportRow) => setRow(row.service.slug, await add(inputFor(row))),
    undoRow: async (row: ImportRow) => {
      await api.deleteSubscription(row.id!);
      setSubscriptions((prev) => prev.filter((s) => s.id !== row.id));
      setRow(row.service.slug, null);
    },
    closeSuggestions: () => setSuggestions(null),
    closeImport: () => setImported(null),
  };
}
