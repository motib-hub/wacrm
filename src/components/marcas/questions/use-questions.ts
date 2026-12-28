"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import * as finance from "@/lib/marcas/finance/api";
import type { FinanceData, InvoiceInput, PlanInput } from "@/lib/marcas/finance/types";
import { createItem, updateItem } from "@/lib/marcas/funnel/api";
import type { FunnelItem } from "@/lib/marcas/funnel/types";
import { shiftDate } from "@/lib/marcas/instagram/tally";
import { firstDay } from "@/lib/marcas/months";
import { deleteAnswers, fetchAnswers, saveAnswers } from "@/lib/marcas/questions/api";
import { NO_INVOICE, openQuestions, SNOOZE_DAYS } from "@/lib/marcas/questions/rules";
import type { Answer, Question, QuestionOf } from "@/lib/marcas/questions/types";

type Db = ReturnType<typeof createClient>;
/** An answer returns how to take it back: one tap is easy to miss. */
type Undo = (db: Db) => Promise<unknown>;

/**
 * The open questions and what each answer writes. Most go straight to the
 * plan, payment or pending item they are about; the rest are remembered
 * in marcas_answers. Like the finance pages, a change waits for the
 * database before it shows.
 */
export function useQuestions(items: FunnelItem[] | null, today: string, reloadItems: () => Promise<void>) {
  const t = useTranslations("Marcas");
  const [read, setRead] = useState<{ finance: FinanceData; answers: Answer[]; at: Date } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const db = createClient();
    try {
      const [data, answers] = await Promise.all([finance.fetchFinance(db), fetchAnswers(db)]);
      setRead({ finance: data, answers, at: new Date() });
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
    async (said: string, action: (db: Db) => Promise<Undo>) => {
      const refresh = () => Promise.all([reload(), reloadItems()]);
      const fail = (err: unknown) => toast.error(t("saveError", { message: err instanceof Error ? err.message : String(err) }));
      try {
        const undo = await action(createClient());
        await refresh();
        toast.success(said, {
          action: { label: t("questions.undo"), onClick: () => void undo(createClient()).then(refresh).catch(fail) },
        });
        return true;
      } catch (err) {
        fail(err);
        return false;
      }
    },
    [reload, reloadItems, t],
  );

  const actions = useMemo(() => {
    const remember = async (db: Db, keys: string[], answer: string, ask_again_on: string | null): Promise<Undo> => {
      await saveAnswers(db, keys.map((key) => ({ key, answer, ask_again_on })));
      return (back) => deleteAnswers(back, keys);
    };
    const patchPlans = async (db: Db, plans: { id: string }[], patch: Partial<PlanInput>, before: Partial<PlanInput>): Promise<Undo> => {
      await Promise.all(plans.map((p) => finance.updatePlan(db, p.id, patch)));
      return (back) => Promise.all(plans.map((p) => finance.updatePlan(back, p.id, before)));
    };
    const saved = t("questions.saved");
    return {
      later: (q: Question) => run(t("questions.savedLater", { days: SNOOZE_DAYS[q.kind] }), (db) => remember(db, q.keys, "despues", shiftDate(today, SNOOZE_DAYS[q.kind]))),
      settle: (q: Question, answer: string) => run(saved, (db) => remember(db, q.keys, answer, null)),
      paid: ({ row }: QuestionOf<"cobro">, clientName: string, amount: number, said: string) =>
        run(said, async (db) => {
          // Paid, but not necessarily today: the day stays open until someone writes it.
          const payment = await finance.createPayment(db, {
            plan_id: row.plan.id, brand_id: row.plan.brand_id, client_name: clientName,
            month: firstDay(row.month), amount_ars: amount, paid_on: null, note: null,
          });
          return (back) => finance.deletePayment(back, payment.id);
        }),
      accepted: ({ plan }: QuestionOf<"propuesta">) => run(saved, (db) => patchPlans(db, [plan], { status: "acordado" }, { status: "propuesto" })),
      noInvoice: (q: QuestionOf<"factura">) => run(saved, (db) => remember(db, q.keys, NO_INVOICE, null)),
      /** Becomes a pending item, and the question waits for it. */
      invoiceToDo: (q: QuestionOf<"factura">, title: string) =>
        run(t("questions.savedItem"), async (db) => {
          const item = await createItem(db, { title, brand_id: q.brandId, owner: "admin" });
          const forget = await remember(db, q.keys, "hacer", shiftDate(today, SNOOZE_DAYS.factura));
          return async (back) => {
            await updateItem(back, item.id, { status: "descartado" });
            await forget(back);
          };
        }),
      addInvoice: (invoice: InvoiceInput) =>
        run(saved, async (db) => {
          const created = await finance.createInvoice(db, invoice);
          return (back) => finance.deleteInvoice(back, created.id);
        }),
      invoiced: ({ plans }: QuestionOf<"facturado">, invoiced: boolean) => run(saved, (db) => patchPlans(db, plans, { invoiced }, { invoiced: null })),
      endsOn: ({ plan }: QuestionOf<"fin">, ends_on: string) => run(saved, (db) => patchPlans(db, [plan], { ends_on }, { ends_on: null })),
      expenseOk: ({ expense }: QuestionOf<"gasto">) =>
        run(saved, async (db) => {
          await finance.updateExpense(db, expense.id, { confirmed: true });
          return (back) => finance.updateExpense(back, expense.id, { confirmed: false });
        }),
      arrived: ({ item }: QuestionOf<"cliente">) =>
        run(saved, async (db) => {
          await updateItem(db, item.id, { status: "hecho" });
          return (back) => updateItem(back, item.id, { status: item.status });
        }),
    };
  }, [run, t, today]);

  const questions = useMemo(
    () => (read && items ? openQuestions({ finance: read.finance, answers: read.answers, items }, today, read.at) : null),
    [read, items, today],
  );
  return { questions, error, actions };
}

export type QuestionActions = ReturnType<typeof useQuestions>["actions"];
