"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { chargeRows, compareRows, monthTotals, unpaidRows } from "@/lib/marcas/finance/rules";
import type { FinanceData } from "@/lib/marcas/finance/types";
import { monthLabel, monthOf, shiftMonth } from "@/lib/marcas/months";
import type { MarcasBrand } from "@/lib/marcas/types";
import { ChargeRowItem } from "./charge-row";
import { ExpenseList } from "./expense-list";
import { money } from "./format";
import { RateControl } from "./rate-control";
import type { FinanceActions } from "./use-finance";

/** One month: who has to pay, who paid, what goes out and what is left. */
export function MonthView({
  data,
  brandsById,
  today,
  actions,
}: {
  data: FinanceData;
  brandsById: Map<string, MarcasBrand>;
  today: string;
  actions: FinanceActions;
}) {
  const t = useTranslations("Marcas.finance");
  const locale = useLocale();
  const current = monthOf(today);
  const [month, setMonth] = useState(current);

  const rows = chargeRows(data, month, current).sort(compareRows);
  const totals = monthTotals(data, month, current);
  const older = unpaidRows(data, current).filter((r) => r.month < month);
  // Income of clients that have no plan here: from before the hub, or former ones.
  const loose = data.payments.filter((p) => monthOf(p.month) === month && !rows.some((r) => r.payment?.id === p.id));
  const pending = rows.filter((r) => r.state === "pendiente").length;
  const nameOf = (brandId: string) => brandsById.get(brandId)?.name ?? brandId;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t("prevMonth")}>
          <ChevronLeft className="size-4" />
        </Button>
        <h2 className="min-w-44 text-center text-base font-semibold text-foreground first-letter:uppercase">{monthLabel(month, locale)}</h2>
        <Button variant="outline" size="icon" onClick={() => setMonth(shiftMonth(month, 1))} aria-label={t("nextMonth")}>
          <ChevronRight className="size-4" />
        </Button>
        {month !== current ? (
          <Button variant="ghost" size="sm" onClick={() => setMonth(current)}>
            {t("thisMonth")}
          </Button>
        ) : null}
        <div className="sm:ml-auto">
          <RateControl key={month} month={month} isCurrent={month === current} fx={data.fx} onSave={actions.saveRate} />
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label={t("agreed")} value={money(totals.agreed)} />
        <Tile label={t("collected")} value={money(totals.collected)} hint={pending > 0 ? t("pendingCount", { count: pending }) : undefined} />
        <Tile label={t("expenses")} value={money(totals.expenses)} />
        <Tile label={t("left")} value={totals.left === null ? "—" : money(totals.left)} hint={t(totals.left === null ? "noExpenses" : totals.approximate ? "approximate" : "leftHint")} strong />
      </dl>

      {older.length > 0 ? (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-foreground">
          {t("olderUnpaid", { list: older.map((r) => `${nameOf(r.plan.brand_id)} (${monthLabel(r.month, locale, "short")})`).join(", ") })}
        </p>
      ) : null}

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-foreground">{t("incomeTitle")}</h3>
        {rows.length === 0 && loose.length === 0 ? (
          <p className="rounded-xl border border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">{t("noPlans")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card px-4 py-1">
            {rows.map((row) => (
              <ChargeRowItem
                // The amount is in the key so an edited payment refreshes its fields.
                key={`${row.plan.id}:${month}:${row.payment?.amount_ars ?? ""}`}
                row={row}
                name={nameOf(row.plan.brand_id)}
                color={brandsById.get(row.plan.brand_id)?.color}
                paymentDetails={data.settings.payment_details}
                today={today}
                actions={actions}
              />
            ))}
            {loose.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-3 text-sm">
                <span className="size-2.5 shrink-0 rounded-full bg-muted-foreground" style={{ backgroundColor: p.brand_id ? brandsById.get(p.brand_id)?.color : undefined }} />
                <span className="min-w-0 flex-1 truncate text-foreground">{(p.brand_id && brandsById.get(p.brand_id)?.name) || p.client_name}</span>
                <span className="tabular-nums text-foreground">{money(p.amount_ars)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ExpenseList data={data} month={month} actions={actions} />
    </div>
  );
}

function Tile({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5 rounded-xl border border-border bg-card p-3 sm:p-4", strong && "border-primary/40 bg-primary/5")}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-lg font-semibold tabular-nums text-foreground sm:text-xl">{value}</dd>
      {hint ? <dd className="text-xs text-muted-foreground">{hint}</dd> : null}
    </div>
  );
}
