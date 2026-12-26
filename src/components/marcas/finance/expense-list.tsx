"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { expensesFor, rateFor, toArs } from "@/lib/marcas/finance/rules";
import type { Currency, Expense, FinanceData } from "@/lib/marcas/finance/types";
import { firstDay, isMonth, monthOf } from "@/lib/marcas/months";
import { NumberField, SelectField, TextField, parseAmount } from "../fields";
import { FormDialog } from "../form-dialog";
import { money } from "./format";
import type { FinanceActions } from "./use-finance";

/** What goes out in a month. Repeats on its own until it is given an end. */
export function ExpenseList({ data, month, actions }: { data: FinanceData; month: string; actions: FinanceActions }) {
  const t = useTranslations("Marcas.finance");
  const [editing, setEditing] = useState<Expense | "new" | null>(null);
  const expenses = expensesFor(data.expenses, month);
  const rate = rateFor(data.fx, month);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{t("expensesTitle")}</h3>
        <Button size="sm" variant="ghost" onClick={() => setEditing("new")}>
          <Plus className="size-3.5" />
          {t("addExpense")}
        </Button>
      </div>
      {expenses.length === 0 ? (
        <p className="rounded-xl border border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">{t("noExpenses")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card px-4 py-1">
          {expenses.map((e) => {
            const ars = toArs(e.amount, e.currency, rate);
            const { id, ...rest } = e;
            return (
              <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                <span className="min-w-0 flex-1 basis-44">
                  <span className="block truncate text-foreground">{e.label}</span>
                  {e.note || e.currency === "USD" || !e.confirmed ? (
                    <span className="block text-xs text-muted-foreground">
                      {[e.confirmed ? null : t("unconfirmed"), e.currency === "USD" ? money(e.amount, "USD") : null, e.note].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </span>
                <span className="tabular-nums text-foreground">{ars === null ? t("rateMissing") : money(ars)}</span>
                {e.confirmed ? null : (
                  <Button size="sm" variant="outline" onClick={() => void actions.saveExpense(id, { ...rest, confirmed: true })}>
                    <Check className="size-3.5" />
                    {t("confirmExpense")}
                  </Button>
                )}
                <Button size="icon" variant="ghost" onClick={() => setEditing(e)} aria-label={t("editExpense", { name: e.label })}>
                  <Pencil className="size-3.5" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {editing ? <ExpenseDialog expense={editing === "new" ? null : editing} month={month} actions={actions} onClose={() => setEditing(null)} /> : null}
    </section>
  );
}

function ExpenseDialog({
  expense,
  month,
  actions,
  onClose,
}: {
  expense: Expense | null;
  month: string;
  actions: FinanceActions;
  onClose: () => void;
}) {
  const t = useTranslations("Marcas.finance");
  const [label, setLabel] = useState(expense?.label ?? "");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [currency, setCurrency] = useState<Currency>(expense?.currency ?? "ARS");
  const [from, setFrom] = useState(monthOf(expense?.starts_on ?? firstDay(month)));
  const [to, setTo] = useState(expense?.ends_on ? monthOf(expense.ends_on) : "");
  const value = parseAmount(amount);

  return (
    <FormDialog
      title={expense ? t("expenseEditTitle") : t("addExpense")}
      canSave={label.trim() !== "" && value !== null && isMonth(from) && (!to || (isMonth(to) && to >= from))}
      onClose={onClose}
      onDelete={expense ? () => actions.removeExpense(expense.id) : undefined}
      onSave={() =>
        actions.saveExpense(expense?.id ?? null, {
          label: label.trim(), amount: value!, currency, starts_on: firstDay(from), ends_on: to ? firstDay(to) : null, confirmed: true, note: expense?.note ?? null,
        })
      }
    >
      <TextField label={t("expenseName")} value={label} onChange={setLabel} maxLength={120} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField label={t("amount")} value={amount} onChange={setAmount} hint={expense ? t("expenseAmountHint") : undefined} />
        <SelectField label={t("currency")} value={currency} onChange={setCurrency} options={[{ value: "ARS", label: "$" }, { value: "USD", label: "USD" }]} />
        <TextField type="month" label={t("from")} value={from} onChange={setFrom} />
        <TextField type="month" label={t("to")} value={to} onChange={setTo} hint={t("toHint")} />
      </div>
    </FormDialog>
  );
}
