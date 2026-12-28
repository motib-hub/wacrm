"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { chargeHistory } from "@/lib/marcas/file/rules";
import { planStage, rowAmount, type PlanStage } from "@/lib/marcas/finance/rules";
import type { Plan } from "@/lib/marcas/finance/types";
import { argentinaDate } from "@/lib/marcas/instagram/tally";
import { monthLabel, monthOf } from "@/lib/marcas/months";
import { cn } from "@/lib/utils";
import { money } from "../finance/format";
import { useFinance } from "../finance/use-finance";
import { Panel, ROW } from "./panel";

const SHOWN: PlanStage[] = ["vigente", "propuesto", "futuro"];
const FIRST = 6;

/** The plan in force and what comes next, and every month charged. Changed in Finanzas. */
export function BrandMoney({ brandId }: { brandId: string }) {
  const t = useTranslations("Marcas");
  const locale = useLocale();
  const { data, error } = useFinance();
  const [all, setAll] = useState(false);
  if (error) return <p className="text-sm text-destructive">{t("loadError", { message: error })}</p>;
  if (!data) return null;

  const month = monthOf(argentinaDate(new Date()));
  const plans = data.plans
    .filter((p) => p.brand_id === brandId)
    .map((plan) => ({ plan, stage: planStage(plan, month) }))
    .filter((p) => SHOWN.includes(p.stage))
    .sort((a, b) => SHOWN.indexOf(a.stage) - SHOWN.indexOf(b.stage));
  const rows = chargeHistory(data, brandId, month);

  return (
    <>
      <Panel title={t("file.plan")}>
        {plans.length === 0 ? <p className="text-sm text-muted-foreground">{t("file.noPlan")}</p> : null}
        <ul className="divide-y divide-border">
          {plans.map(({ plan, stage }) => (
            <PlanRow key={plan.id} plan={plan} stage={stage} />
          ))}
        </ul>
      </Panel>
      {rows.length > 0 ? (
        <Panel title={t("file.charges")}>
          <ul className="divide-y divide-border">
            {(all ? rows : rows.slice(0, FIRST)).map((row) => (
              <li key={`${row.plan.id}:${row.month}`} className={ROW}>
                <span className="min-w-0">
                  <span className="block text-foreground">{monthLabel(row.month, locale)}</span>
                  <span className={cn("block text-xs", row.missingInvoice ? "font-medium text-destructive" : "text-muted-foreground")}>
                    {row.missingInvoice
                      ? t("file.missingInvoice")
                      : row.invoices.length > 0
                        ? t("file.invoice", { numbers: row.invoices.map((i) => i.number ?? "?").join(", ") })
                        : t("file.withoutInvoice")}
                  </span>
                </span>
                <span className="shrink-0 text-right tabular-nums text-foreground">
                  {row.expected === null && !row.payment ? t("finance.rateMissing") : money(rowAmount(row))}
                  <span className={cn("block text-xs", row.state === "cobrado" ? "text-primary" : "font-medium text-destructive")}>
                    {t(`finance.state.${row.state}`)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-4 text-sm text-primary">
            {rows.length > FIRST ? (
              <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="rounded-md py-1 hover:underline">
                {all ? t("file.less") : t("file.more", { count: rows.length - FIRST })}
              </button>
            ) : null}
            <Link href="/marcas/finanzas" className="rounded-md py-1 hover:underline">
              {t("file.goFinance")}
            </Link>
          </div>
        </Panel>
      ) : null}
    </>
  );
}

function PlanRow({ plan, stage }: { plan: Plan; stage: PlanStage }) {
  const t = useTranslations("Marcas.file");
  const locale = useLocale();
  const from = monthLabel(monthOf(plan.starts_on), locale);
  return (
    <li className="flex flex-col gap-1.5 py-2.5 text-sm">
      <span className="flex items-start justify-between gap-3">
        <span className="font-medium text-foreground">{plan.name}</span>
        <span className="shrink-0 font-medium tabular-nums text-foreground">
          {plan.kind === "mensual" ? t("perMonth", { amount: money(plan.amount, plan.currency) }) : money(plan.amount, plan.currency)}
        </span>
      </span>
      <span className="text-xs text-muted-foreground">
        {[
          stage === "propuesto" ? t("proposal") : null,
          plan.kind === "proyecto" ? from : plan.ends_on ? t("fromTo", { from, to: monthLabel(monthOf(plan.ends_on), locale) }) : t("fromOn", { from }),
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
      {plan.scope ? <p className="whitespace-pre-line leading-relaxed text-foreground">{plan.scope}</p> : <p className="text-muted-foreground">{t("noScope")}</p>}
    </li>
  );
}
