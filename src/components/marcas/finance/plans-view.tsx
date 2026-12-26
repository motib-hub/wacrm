"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { planGaps, planStage, type PlanStage } from "@/lib/marcas/finance/rules";
import type { FinanceData, Plan } from "@/lib/marcas/finance/types";
import { monthLabel, monthOf } from "@/lib/marcas/months";
import type { MarcasBrand } from "@/lib/marcas/types";
import { dayLabel } from "../content/content-style";
import { money } from "./format";
import { PaymentDetails } from "./payment-details";
import { PlanDialog } from "./plan-dialog";
import type { FinanceActions } from "./use-finance";

const STAGES: readonly PlanStage[] = ["vigente", "propuesto", "futuro", "terminado"];

/** What was agreed with each client, and what each agreement still doesn't say. */
export function PlansView({
  data,
  brands,
  brandsById,
  today,
  actions,
}: {
  data: FinanceData;
  brands: MarcasBrand[];
  brandsById: Map<string, MarcasBrand>;
  today: string;
  actions: FinanceActions;
}) {
  const t = useTranslations("Marcas.finance");
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const current = monthOf(today);

  return (
    <div className="flex flex-col gap-6">
      <Button size="sm" className="w-fit" onClick={() => setEditing("new")}>
        <Plus className="size-4" />
        {t("addPlan")}
      </Button>
      {data.plans.length === 0 ? <p className="text-sm text-muted-foreground">{t("noPlans")}</p> : null}
      {STAGES.map((stage) => {
        const plans = data.plans.filter((p) => planStage(p, current) === stage);
        if (plans.length === 0) return null;
        return (
          <section key={stage} className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              {t(`stage.${stage}`)} <span className="font-normal tabular-nums text-muted-foreground">{plans.length}</span>
            </h2>
            <ul className={cn("grid gap-3", stage === "terminado" ? "sm:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2")}>
              {plans.map((plan) => (
                <PlanCard key={plan.id} plan={plan} brand={brandsById.get(plan.brand_id)} stage={stage} onEdit={() => setEditing(plan)} />
              ))}
            </ul>
          </section>
        );
      })}
      <PaymentDetails key={data.settings.payment_details} value={data.settings.payment_details} onSave={actions.saveSettings} />
      {editing ? (
        <PlanDialog plan={editing === "new" ? null : editing} brands={brands} today={today} actions={actions} onClose={() => setEditing(null)} />
      ) : null}
    </div>
  );
}

function PlanCard({ plan, brand, stage, onEdit }: { plan: Plan; brand: MarcasBrand | undefined; stage: PlanStage; onEdit: () => void }) {
  const t = useTranslations("Marcas.finance");
  const locale = useLocale();
  const gaps = stage === "terminado" ? [] : planGaps(plan);
  const month = (date: string) => monthLabel(monthOf(date), locale, "short").replace(".", "") + ` ${date.slice(0, 4)}`;
  const period =
    plan.kind === "proyecto"
      ? t("oneOff", { month: month(plan.starts_on) })
      : plan.ends_on
        ? t("period", { from: month(plan.starts_on), to: month(plan.ends_on) })
        : t("since", { from: month(plan.starts_on) });

  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <div className="flex items-start gap-2">
        <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-muted-foreground" style={{ backgroundColor: brand?.color }} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-foreground">{brand?.name ?? plan.brand_id}</h3>
          <p className="text-xs text-muted-foreground">
            {plan.name}
            {plan.payer ? ` · ${t("paidBy", { name: plan.payer })}` : ""}
          </p>
        </div>
        <Button size="icon" variant="ghost" onClick={onEdit} aria-label={t("editPlan", { name: `${brand?.name ?? plan.brand_id}, ${plan.name}` })}>
          <Pencil className="size-3.5" />
        </Button>
      </div>
      <p className="text-base font-semibold tabular-nums text-foreground">
        {money(plan.amount, plan.currency)}
        {plan.kind === "mensual" ? <span className="text-sm font-normal text-muted-foreground"> {t("perMonth")}</span> : null}
      </p>
      <p className="text-xs text-muted-foreground">{period}</p>
      {plan.next_adjust_on ? (
        <p className="text-xs text-muted-foreground">
          {t("nextAdjust", { date: dayLabel(plan.next_adjust_on, locale) })}
          {plan.adjust_note ? ` · ${plan.adjust_note}` : ""}
        </p>
      ) : null}
      {plan.scope && stage !== "terminado" ? <p className="whitespace-pre-line text-xs leading-relaxed text-foreground">{plan.scope}</p> : null}
      {plan.note ? <p className="text-xs leading-relaxed text-muted-foreground">{plan.note}</p> : null}
      {gaps.length > 0 ? (
        <p className="text-xs font-medium text-amber-600 dark:text-amber-300">{t("gaps", { list: gaps.map((g) => t(`gap.${g}`)).join(", ") })}</p>
      ) : null}
    </li>
  );
}
