"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import * as api from "@/lib/marcas/finance/api";
import { planWithNewPrice, toArs, type ChargeRow } from "@/lib/marcas/finance/rules";
import type { ExpenseInput, FinanceData, FinanceSettings, InvoiceInput, Payment, Plan, PlanInput } from "@/lib/marcas/finance/types";
import { firstDay, monthOf } from "@/lib/marcas/months";
import { fetchAnswers } from "@/lib/marcas/questions/api";
import { withWaivedInvoices } from "@/lib/marcas/questions/rules";

/**
 * Everything the finance pages show, and every change they make. A change
 * waits for the database before it shows: with money, "looks saved" is
 * worse than a short wait. Each action resolves to whether it went through.
 */
export function useFinance() {
  const t = useTranslations("Marcas");
  const [data, setData] = useState<FinanceData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const db = createClient();
      const [finance, answers] = await Promise.all([api.fetchFinance(db), fetchAnswers(db)]);
      setData(withWaivedInvoices(finance, answers));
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
      collect: (row: ChargeRow, clientName: string, today: string, amount: number) =>
        run((db) =>
          api.createPayment(db, {
            plan_id: row.plan.id,
            brand_id: row.plan.brand_id,
            client_name: clientName,
            month: firstDay(row.month),
            amount_ars: amount,
            paid_on: today,
            note: null,
          }),
        ),
      editPayment: (id: string, patch: Partial<Pick<Payment, "amount_ars" | "paid_on">>) => run((db) => api.updatePayment(db, id, patch)),
      undoPayment: (id: string) => run((db) => api.deletePayment(db, id)),
      addInvoice: (invoice: InvoiceInput) => run((db) => api.createInvoice(db, invoice)),
      savePlan: (id: string | null, plan: PlanInput) => run((db) => (id ? api.updatePlan(db, id, plan) : api.createPlan(db, plan))),
      removePlan: (id: string) => run((db) => api.deletePlan(db, id)),
      /** Keeps the old price for the months before `month`. */
      changePrice: (plan: Plan, month: string, amount: number) =>
        run(async (db) => {
          if (month <= monthOf(plan.starts_on)) return api.updatePlan(db, plan.id, { amount, next_adjust_on: null });
          const { closed, next } = planWithNewPrice(plan, month, amount);
          // New one first: if closing fails, a visible overlap beats a silent gap.
          const created = await api.createPlan(db, next);
          await api.movePayments(db, plan.id, created.id, month);
          return api.updatePlan(db, plan.id, { ...closed, next_adjust_on: null });
        }),
      saveExpense: (id: string | null, expense: ExpenseInput) => run((db) => (id ? api.updateExpense(db, id, expense) : api.createExpense(db, expense))),
      removeExpense: (id: string) => run((db) => api.deleteExpense(db, id)),
      saveRate: (month: string, rate: number) => run((db) => api.saveRate(db, month, rate)),
      saveSettings: (patch: Partial<FinanceSettings>) => run((db) => api.saveSettings(db, patch)),
    }),
    [run],
  );

  return { data, error, actions };
}

export type FinanceActions = ReturnType<typeof useFinance>["actions"];

/** Today's dollar, asked once and only when something needs it. */
export async function fetchTodayRate(): Promise<number | null> {
  try {
    const res = await fetch("/api/marcas/finance/dollar");
    return res.ok ? ((await res.json()) as { rate: number }).rate : null;
  } catch {
    return null;
  }
}

/**
 * Pesos to write down as collected; null = no dollar to convert with. A
 * month without a dollar of its own uses today's: it is closer to what
 * came in than last month's.
 */
export async function amountToCollect(row: ChargeRow): Promise<number | null> {
  const rate = row.estimated ? await fetchTodayRate() : null;
  return (rate === null ? null : toArs(row.plan.amount, row.plan.currency, rate)) ?? row.expected;
}
