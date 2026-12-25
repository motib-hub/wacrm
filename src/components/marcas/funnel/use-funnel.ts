"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { createItem, fetchOpenItems, fetchSignals, markSignal, updateItem } from "@/lib/marcas/funnel/api";
import { isOpen } from "@/lib/marcas/funnel/rules";
import type { FunnelItem, FunnelItemPatch, ItemOwner, NewFunnelItem, SignalStatus } from "@/lib/marcas/funnel/types";
import type { MarcasMember } from "@/lib/marcas/types";

/**
 * Open funnel items (RLS decides which) and, for admins, the signals.
 * Edits are optimistic and roll back with a toast, like the task board.
 */
export function useFunnel({ withSignals }: { withSignals: boolean }) {
  const t = useTranslations("Marcas");
  const [items, setItems] = useState<FunnelItem[] | null>(null);
  const [signals, setSignals] = useState<SignalStatus[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const db = createClient();
    try {
      const [open, status] = await Promise.all([fetchOpenItems(db), withSignals ? fetchSignals(db) : []]);
      setItems(open);
      setSignals(status);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [withSignals]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
  }, [reload]);

  const fail = useCallback(
    (err: unknown) => toast.error(t("saveError", { message: err instanceof Error ? err.message : String(err) })),
    [t],
  );

  const add = useCallback(
    async (item: NewFunnelItem) => {
      try {
        const created = await createItem(createClient(), item);
        setItems((prev) => [created, ...(prev ?? [])]);
        return true;
      } catch (err) {
        fail(err);
        return false;
      }
    },
    [fail],
  );

  const update = useCallback(
    async (item: FunnelItem, patch: FunnelItemPatch) => {
      const put = (next: FunnelItem) =>
        setItems((prev) => (prev ? [...prev.filter((x) => x.id !== next.id), ...(isOpen(next) ? [next] : [])] : prev));
      put({ ...item, ...patch });
      try {
        put(await updateItem(createClient(), item.id, patch));
      } catch (err) {
        put(item);
        fail(err);
      }
    },
    [fail],
  );

  const mark = useCallback(
    async (id: string) => {
      try {
        const db = createClient();
        await markSignal(db, id);
        setSignals(await fetchSignals(db));
      } catch (err) {
        fail(err);
      }
    },
    [fail],
  );

  return { items, signals, error, add, update, mark, reload };
}

/** Owner names: the person's when there is only one in that role. */
export function useOwnerLabels(members: MarcasMember[]): Record<ItemOwner, string> {
  const t = useTranslations("Marcas.funnel.owner");
  return useMemo(() => {
    const only = (role: MarcasMember["role"]) => {
      const names = members.filter((m) => m.role === role).map((m) => m.display_name);
      return names.length === 1 ? names[0] : null;
    };
    return { admin: only("admin") ?? t("admin"), claude: t("claude"), equipo: only("equipo") ?? t("equipo"), cliente: t("cliente") };
  }, [members, t]);
}
