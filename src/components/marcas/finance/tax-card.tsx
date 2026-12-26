"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { taxStatus } from "@/lib/marcas/finance/rules";
import type { FinanceData } from "@/lib/marcas/finance/types";
import { dayLabel } from "../content/content-style";
import { NumberField, TextField, parseAmount } from "../fields";
import { FormDialog } from "../form-dialog";
import { money } from "./format";
import type { FinanceActions } from "./use-finance";

/** From here the category is close enough to its cap to plan ahead. */
const NEAR_CAP = 0.9;

/** How close the year is to the monotributo cap, by ARCA's own count. */
export function TaxCard({ data, today, actions }: { data: FinanceData; today: string; actions: FinanceActions }) {
  const t = useTranslations("Marcas.finance");
  const locale = useLocale();
  const [editing, setEditing] = useState(false);
  const tax = taxStatus(data.settings, data.invoices);

  return (
    <section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{tax ? t("taxTitle", { category: tax.category }) : t("taxTitleEmpty")}</h2>
        <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
          <Pencil className="size-3.5" />
          {t("taxUpdate")}
        </Button>
      </div>
      {tax ? (
        <>
          <div
            role="meter"
            aria-label={t("taxTitle", { category: tax.category })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.round(tax.ratio * 100))}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn("h-full rounded-full", tax.ratio >= 1 ? "bg-destructive" : tax.ratio >= NEAR_CAP ? "bg-amber-500" : "bg-primary")}
              style={{ width: `${Math.min(100, tax.ratio * 100)}%` }}
            />
          </div>
          <p className="text-sm text-foreground">
            {tax.left >= 0
              ? t("taxLeft", { used: money(tax.used), cap: money(tax.cap), left: money(tax.left) })
              : t("taxOver", { used: money(tax.used), cap: money(tax.cap), over: money(-tax.left) })}
          </p>
          <p className="text-xs text-muted-foreground">{t("taxSource", { date: dayLabel(tax.asOf, locale), count: tax.added })}</p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t("taxEmpty")}</p>
      )}
      {editing ? <TaxDialog data={data} today={today} actions={actions} onClose={() => setEditing(false)} /> : null}
    </section>
  );
}

function TaxDialog({ data, today, actions, onClose }: { data: FinanceData; today: string; actions: FinanceActions; onClose: () => void }) {
  const t = useTranslations("Marcas.finance");
  const s = data.settings;
  const [category, setCategory] = useState(s.tax_category ?? "");
  const [cap, setCap] = useState(s.tax_cap === null ? "" : String(s.tax_cap));
  const [invoiced, setInvoiced] = useState(s.tax_invoiced === null ? "" : String(s.tax_invoiced));
  const [asOf, setAsOf] = useState(today);
  const capValue = parseAmount(cap);
  const invoicedValue = parseAmount(invoiced);

  return (
    <FormDialog
      title={t("taxUpdate")}
      canSave={category.trim() !== "" && capValue !== null && capValue > 0 && invoicedValue !== null && Boolean(asOf)}
      onClose={onClose}
      onSave={() => actions.saveSettings({ tax_category: category.trim().toUpperCase(), tax_cap: capValue, tax_invoiced: invoicedValue, tax_as_of: asOf })}
    >
      <p className="text-sm text-muted-foreground">{t("taxDialogHint")}</p>
      <div className="grid grid-cols-2 gap-3">
        <TextField label={t("taxCategory")} value={category} onChange={setCategory} maxLength={5} />
        <TextField type="date" label={t("taxAsOf")} value={asOf} onChange={setAsOf} />
        <NumberField label={t("taxInvoiced")} value={invoiced} onChange={setInvoiced} />
        <NumberField label={t("taxCap")} value={cap} onChange={setCap} />
      </div>
    </FormDialog>
  );
}
