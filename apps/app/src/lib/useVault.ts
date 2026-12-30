import { useCallback, useEffect, useState } from "react";
import type { Member, VaultInput, VaultItem } from "@cadence/shared";
import { api } from "./api";

/** The documents list. Reloads when household members change, since removing one detaches their items. */
export function useVault(userId: string | null, members: Member[]) {
  const [items, setItems] = useState<VaultItem[]>([]);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      setItems((await api.listVault()).items);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      setItems([]);
      return;
    }
    reload();
  }, [userId, members, reload]);

  const put = (item: VaultItem) =>
    setItems((prev) =>
      [...prev.filter((i) => i.id !== item.id), item].sort((a, b) => a.expiresOn.localeCompare(b.expiresOn)),
    );

  return {
    items,
    failed,
    reload,
    save: async (input: VaultInput, id?: string) =>
      put((await (id ? api.updateVault(id, input) : api.createVault(input))).item),
    renew: async (id: string) => put((await api.renewVault(id)).item),
    remove: async (id: string) => {
      await api.deleteVault(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    },
  };
}
