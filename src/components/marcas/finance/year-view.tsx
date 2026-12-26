"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { missingInvoices, yearGrid } from "@/lib/marcas/finance/rules";
import type { FinanceData } from "@/lib/marcas/finance/types";
import { monthLabel, monthOf } from "@/lib/marcas/months";
import type { MarcasBrand } from "@/lib/marcas/types";
import { compactMoney, money } from "./format";
import { TaxCard } from "./tax-card";
import type { FinanceActions } from "./use-finance";

/** The year at a glance: who paid what, how much each client weighs, taxes. */
export function YearView({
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
  const [year, setYear] = useState(current.slice(0, 4));
  const names = new Map([...brandsById].map(([id, b]) => [id, b.name]));
  const rows = yearGrid(data, year, names, current);
  const missing = missingInvoices(data, current).filter((r) => r.month.startsWith(year));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  const total = (i: number) => rows.reduce((a, r) => a + r.cells[i].collected, 0);
  const move = (by: number) => setYear(String(Number(year) + by));

  return (
    <div className="flex flex-col gap-5">
      <TaxCard data={data} today={today} actions={actions} />

      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => move(-1)} aria-label={t("prevYear")}>
          <ChevronLeft className="size-4" />
        </Button>
        <h2 className="min-w-16 text-center text-base font-semibold tabular-nums text-foreground">{year}</h2>
        <Button variant="outline" size="icon" onClick={() => move(1)} aria-label={t("nextYear")}>
          <ChevronRight className="size-4" />
        </Button>
        <span className="ml-auto text-sm text-muted-foreground">{t("yearTotal", { total: money(rows.reduce((a, r) => a + r.total, 0)) })}</span>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">{t("emptyYear")}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[60rem] text-right text-xs tabular-nums">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="sticky left-0 z-10 bg-card px-3 py-2.5 text-left font-medium">{t("client")}</th>
                {months.map((m) => (
                  <th key={m} scope="col" className={cn("px-2 py-2.5 font-medium", m === current && "text-foreground")}>
                    {monthLabel(m, locale, "short").replace(".", "")}
                  </th>
                ))}
                <th scope="col" className="px-3 py-2.5 font-medium">{t("total")}</th>
                <th scope="col" className="px-3 py-2.5 font-medium">{t("share")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-b border-border last:border-0">
                  <th scope="row" className="sticky left-0 z-10 max-w-36 truncate bg-card px-3 py-2.5 text-left font-medium text-foreground">{r.name}</th>
                  {r.cells.map((c) => (
                    <td key={c.month} className="px-2 py-2.5 text-foreground" title={c.invoiced > 0 ? t("invoicedCell", { amount: money(c.invoiced) }) : undefined}>
                      {c.collected > 0 ? compactMoney(c.collected) : c.pending ? null : <span className="text-muted-foreground/50">·</span>}
                      {c.pending ? <span className="block font-medium text-amber-600 dark:text-amber-300">{t("pendingCell")}</span> : null}
                    </td>
                  ))}
                  <td className="px-3 py-2.5 font-semibold text-foreground">{compactMoney(r.total)}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">{Math.round(r.share * 100)} %</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border font-semibold text-foreground">
                <th scope="row" className="sticky left-0 z-10 bg-card px-3 py-2.5 text-left">{t("total")}</th>
                {months.map((m, i) => (
                  <td key={m} className="px-2 py-2.5">{total(i) > 0 ? compactMoney(total(i)) : ""}</td>
                ))}
                <td className="px-3 py-2.5">{compactMoney(rows.reduce((a, r) => a + r.total, 0))}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {missing.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-sm font-semibold text-foreground">{t("missingInvoicesTitle", { count: missing.length })}</h3>
          <p className="text-sm text-muted-foreground">
            {missing.map((r) => `${names.get(r.plan.brand_id) ?? r.plan.brand_id} (${monthLabel(r.month, locale, "short").replace(".", "")})`).join(", ")}
          </p>
        </section>
      ) : null}
    </div>
  );
}
