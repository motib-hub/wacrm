"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { createDate, deleteDate, fetchDates, updateDate } from "@/lib/marcas/agenda/api";
import { agendaEntries, completeDate, type AgendaSources } from "@/lib/marcas/agenda/rules";
import type { AgendaDate, AgendaDateInput } from "@/lib/marcas/agenda/types";
import { fetchFinance } from "@/lib/marcas/finance/api";
import { fetchOpenItems, fetchSignals } from "@/lib/marcas/funnel/api";

/** Every dated thing the hub knows, read from the modules that own them. */
export function useAgenda(today: string) {
  const t = useTranslations("Marcas");
  const [sources, setSources] = useState<AgendaSources | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const db = createClient();
    try {
      const [dates, items, signals, finance] = await Promise.all([fetchDates(db), fetchOpenItems(db), fetchSignals(db), fetchFinance(db)]);
      setSources({ dates, items, signals, finance });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
  }, [reload]);

  const run = useCallback(
    async (action: (db: ReturnType<typeof createClient>) => Promise<unknown>) => {
      try {
        await action(createClient());
        await reload();
        return true;
      } catch (err) {
        toast.error(t("saveError", { message: err instanceof Error ? err.message : String(err) }));
        return false;
      }
    },
    [reload, t],
  );

  const actions = useMemo(
    () => ({
      save: (id: string | null, date: AgendaDateInput) => run((db) => (id ? updateDate(db, id, date) : createDate(db, date))),
      remove: (id: string) => run((db) => deleteDate(db, id)),
      complete: (date: AgendaDate) => run((db) => updateDate(db, date.id, completeDate(date, today, new Date().toISOString()))),
    }),
    [run, today],
  );

  const entries = useMemo(() => (sources ? agendaEntries(sources, today) : null), [sources, today]);
  return { entries, sources, error, actions };
}

export type AgendaActions = ReturnType<typeof useAgenda>["actions"];
