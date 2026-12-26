"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Currency, Plan, PlanInput, PlanKind, PlanStatus } from "@/lib/marcas/finance/types";
import { firstDay, isMonth, monthOf } from "@/lib/marcas/months";
import type { MarcasBrand } from "@/lib/marcas/types";
import { AreaField, NumberField, SelectField, TextField, parseAmount } from "../fields";
import { FormDialog } from "../form-dialog";
import type { FinanceActions } from "./use-finance";

type Invoiced = "yes" | "no" | "unknown";

/**
 * One agreement. On a running monthly plan a new amount asks from which
 * month it applies, so the months already charged keep their price.
 */
export function PlanDialog({
  plan,
  brands,
  today,
  actions,
  onClose,
}: {
  plan: Plan | null;
  brands: MarcasBrand[];
  today: string;
  actions: FinanceActions;
  onClose: () => void;
}) {
  const t = useTranslations("Marcas.finance");
  const current = monthOf(today);
  const [brandId, setBrandId] = useState(plan?.brand_id ?? brands[0]?.id ?? "");
  const [name, setName] = useState(plan?.name ?? "");
  const [kind, setKind] = useState<PlanKind>(plan?.kind ?? "mensual");
  const [status, setStatus] = useState<PlanStatus>(plan?.status ?? "propuesto");
  const [amount, setAmount] = useState(plan ? String(plan.amount) : "");
  const [currency, setCurrency] = useState<Currency>(plan?.currency ?? "ARS");
  const [from, setFrom] = useState(plan ? monthOf(plan.starts_on) : current);
  const [to, setTo] = useState(plan?.ends_on ? monthOf(plan.ends_on) : "");
  const [payer, setPayer] = useState(plan?.payer ?? "");
  const [invoiced, setInvoiced] = useState<Invoiced>(plan?.invoiced == null ? "unknown" : plan.invoiced ? "yes" : "no");
  const [scope, setScope] = useState(plan?.scope ?? "");
  const [note, setNote] = useState(plan?.note ?? "");
  const [adjustOn, setAdjustOn] = useState(plan?.next_adjust_on ?? "");
  const [adjustNote, setAdjustNote] = useState(plan?.adjust_note ?? "");
  const [priceFrom, setPriceFrom] = useState(current);

  const value = parseAmount(amount);
  const running = plan !== null && plan.kind === "mensual" && plan.status === "acordado" && monthOf(plan.starts_on) < current;
  const priceChanged = running && value !== null && value !== plan.amount;
  const monthly = kind === "mensual";
  const validPeriod = isMonth(from) && (!monthly || !to || (isMonth(to) && to >= from));
  const validPrice = !priceChanged || (isMonth(priceFrom) && priceFrom > from && (!to || priceFrom <= to));

  const save = async () => {
    const input: PlanInput = {
      brand_id: brandId, name: name.trim(), kind, status, currency,
      amount: priceChanged ? plan.amount : value!,
      starts_on: firstDay(from), ends_on: monthly && to ? firstDay(to) : null,
      payer: payer.trim() || null, invoiced: invoiced === "unknown" ? null : invoiced === "yes",
      scope: scope.trim() || null, note: note.trim() || null,
      adjust_note: adjustNote.trim() || null, next_adjust_on: adjustOn || null,
    };
    if (!priceChanged) return actions.savePlan(plan?.id ?? null, input);
    return actions.changePrice({ ...input, id: plan.id }, priceFrom, value!);
  };

  return (
    <FormDialog
      title={plan ? t("planEditTitle") : t("addPlan")}
      canSave={Boolean(brandId) && name.trim() !== "" && value !== null && validPeriod && validPrice}
      onSave={save}
      onDelete={plan ? () => actions.removePlan(plan.id) : undefined}
      onClose={onClose}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label={t("client")} value={brandId} onChange={setBrandId} options={brands.map((b) => ({ value: b.id, label: b.name }))} />
        <TextField label={t("planName")} value={name} onChange={setName} maxLength={120} />
        <SelectField
          label={t("planStatus")}
          value={status}
          onChange={setStatus}
          options={[{ value: "propuesto", label: t("status.propuesto") }, { value: "acordado", label: t("status.acordado") }]}
        />
        <SelectField
          label={t("planKind")}
          value={kind}
          onChange={setKind}
          options={[{ value: "mensual", label: t("kind.mensual") }, { value: "proyecto", label: t("kind.proyecto") }]}
        />
        <NumberField label={t("amount")} value={amount} onChange={setAmount} />
        <SelectField label={t("currency")} value={currency} onChange={setCurrency} options={[{ value: "ARS", label: "$" }, { value: "USD", label: "USD" }]} />
      </div>
      {priceChanged ? <TextField type="month" label={t("priceFrom")} hint={t("priceFromHint")} value={priceFrom} onChange={setPriceFrom} /> : null}
      <div className="grid grid-cols-2 gap-3">
        <TextField type="month" label={monthly ? t("from") : t("projectMonth")} value={from} onChange={setFrom} />
        {monthly ? <TextField type="month" label={t("lastMonth")} value={to} onChange={setTo} /> : null}
      </div>
      <AreaField label={t("scope")} hint={t("scopeHint")} value={scope} onChange={setScope} maxLength={4000} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label={t("payer")} value={payer} onChange={setPayer} maxLength={120} />
        <SelectField
          label={t("invoicedLabel")}
          value={invoiced}
          onChange={setInvoiced}
          options={[{ value: "unknown", label: t("invoicedUnknown") }, { value: "yes", label: t("invoicedYes") }, { value: "no", label: t("invoicedNo") }]}
        />
        {monthly ? <TextField type="date" label={t("adjustOn")} value={adjustOn} onChange={setAdjustOn} /> : null}
        {monthly ? <TextField label={t("adjustNote")} value={adjustNote} onChange={setAdjustNote} maxLength={300} /> : null}
      </div>
      <AreaField label={t("note")} value={note} onChange={setNote} maxLength={2000} />
    </FormDialog>
  );
}
