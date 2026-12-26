"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, Copy, FilePlus2, Loader2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { chargeMessage } from "@/lib/marcas/finance/message";
import { rowAmount, toArs, type ChargeRow } from "@/lib/marcas/finance/rules";
import { NumberField, TextField, parseAmount } from "../fields";
import { money } from "./format";
import { InvoiceDialog } from "./invoice-dialog";
import { fetchTodayRate, type FinanceActions } from "./use-finance";

const STATE_CHIP: Record<ChargeRow["state"], string> = {
  cobrado: "border-primary/40 bg-primary/10 text-primary",
  pendiente: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  propuesto: "border-border bg-muted text-muted-foreground",
  futuro: "border-border bg-muted text-muted-foreground",
};

/**
 * One client in one month. Closed: how much and whether it came in, with
 * "collected" at hand. Open: the message to ask for it, the exact amount
 * and day once it is paid, and its invoice.
 */
export function ChargeRowItem({
  row,
  name,
  color,
  paymentDetails,
  today,
  actions,
}: {
  row: ChargeRow;
  name: string;
  color: string | undefined;
  paymentDetails: string | null;
  today: string;
  actions: FinanceActions;
}) {
  const t = useTranslations("Marcas.finance");
  const { plan, payment } = row;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [invoicing, setInvoicing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [amount, setAmount] = useState(payment ? String(payment.amount_ars) : "");
  const [paidOn, setPaidOn] = useState(payment?.paid_on ?? "");
  const canCollect = !payment && row.state !== "propuesto";

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    await action();
    setBusy(false);
  };

  const collect = () =>
    run(async () => {
      // No dollar of its own yet: today's is closer to what came in than last month's.
      const rate = row.estimated ? await fetchTodayRate() : null;
      const value = (rate === null ? null : toArs(plan.amount, plan.currency, rate)) ?? row.expected;
      if (value === null) toast.error(t("rateFailed"));
      else await actions.collect(row, name, today, value);
    });

  const copyMessage = () =>
    run(async () => {
      const text = chargeMessage({
        plan,
        month: row.month,
        rate: plan.currency === "USD" ? await fetchTodayRate() : null,
        today,
        paymentDetails,
      });
      if (!text) {
        toast.error(t("rateFailed"));
        return;
      }
      // Shown as well: it can be checked, and copied by hand if the browser refuses.
      setMessage(text);
      try {
        await navigator.clipboard.writeText(text);
        toast.success(t("messageCopied"));
      } catch {
        toast.error(t("copyFailed"));
      }
    });

  return (
    <li className="flex flex-col gap-3 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-1 basis-52 items-center gap-2 text-left">
          <span className="size-2.5 shrink-0 rounded-full bg-muted-foreground" style={{ backgroundColor: color }} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">{name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {plan.name}
              {plan.currency === "USD" ? ` · ${money(plan.amount, "USD")}` : ""}
              {row.missingInvoice ? ` · ${t("noInvoice")}` : ""}
            </span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        <span className="min-w-24 text-right text-sm font-medium tabular-nums text-foreground">{row.expected === null && !payment ? t("rateMissing") : money(rowAmount(row))}</span>
        {canCollect ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void collect()}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {t("collect")}
          </Button>
        ) : (
          <span className={cn("min-w-24 rounded-full border px-2.5 py-1 text-center text-xs font-medium", STATE_CHIP[row.state])}>{t(`state.${row.state}`)}</span>
        )}
      </div>

      {open ? (
        <div className="flex flex-col gap-3 pl-4">
          {plan.note ? <p className="text-xs leading-relaxed text-muted-foreground">{plan.note}</p> : null}
          {row.state === "propuesto" ? <p className="text-xs text-muted-foreground">{t("proposalHint")}</p> : null}
          {payment ? (
            <div className="flex flex-wrap items-end gap-2">
              <NumberField label={t("amountPaid")} value={amount} onChange={setAmount} className="w-36" />
              <TextField type="date" label={t("paidOn")} value={paidOn} onChange={setPaidOn} className="w-40" />
              <Button
                size="sm"
                disabled={busy || parseAmount(amount) === null || (parseAmount(amount) === payment.amount_ars && (paidOn || null) === payment.paid_on)}
                onClick={() => void run(() => actions.editPayment(payment.id, { amount_ars: parseAmount(amount)!, paid_on: paidOn || null }))}
              >
                {t("savePayment")}
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => actions.undoPayment(payment.id))}>
                <Undo2 className="size-3.5" />
                {t("undo")}
              </Button>
            </div>
          ) : null}
          {message ? (
            <p className="select-all whitespace-pre-wrap break-words rounded-md border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-foreground">
              {message}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            {!payment && row.state !== "propuesto" ? (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void copyMessage()}>
                <Copy className="size-3.5" />
                {t("copyMessage")}
              </Button>
            ) : null}
            {row.invoices.map((i) => (
              <span key={i.id} className="text-xs text-muted-foreground">
                {t("invoiceLine", { number: i.number ?? "", amount: money(i.amount_ars) })}
              </span>
            ))}
            {row.state !== "propuesto" ? (
              <Button size="sm" variant="ghost" onClick={() => setInvoicing(true)}>
                <FilePlus2 className="size-3.5" />
                {t("addInvoice")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {invoicing ? (
        <InvoiceDialog
          brandId={plan.brand_id}
          clientName={name}
          month={row.month}
          amount={rowAmount(row)}
          today={today}
          onSave={actions.addInvoice}
          onClose={() => setInvoicing(false)}
        />
      ) : null}
    </li>
  );
}
