"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { monthLabel, monthOf } from "@/lib/marcas/months";
import { endChoices } from "@/lib/marcas/questions/rules";
import type { Question } from "@/lib/marcas/questions/types";
import type { MarcasBrand } from "@/lib/marcas/types";
import { money } from "../finance/format";
import { InvoiceDialog } from "../finance/invoice-dialog";
import { amountToCollect } from "../finance/use-finance";
import type { QuestionActions } from "./use-questions";

interface Choice {
  label: string;
  run: () => Promise<unknown> | void;
}

/** One question: what the hub noticed, why it asks, and the answers as buttons. */
export function QuestionRow({ question: q, brand, today, actions }: { question: Question; brand: MarcasBrand | undefined; today: string; actions: QuestionActions }) {
  const t = useTranslations("Marcas.questions");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [invoicing, setInvoicing] = useState(false);
  const client = brand?.name ?? q.brandId ?? "";
  // This year's months go by name alone: "octubre y diciembre".
  const month = (date: string) => {
    const sameYear = date.slice(0, 4) === today.slice(0, 4);
    return monthLabel(monthOf(date), locale, sameYear ? "name" : "long");
  };

  const describe = (): { text: string; why: string; choices: Choice[]; edit?: boolean } => {
    switch (q.kind) {
      case "cobro":
        return {
          text: t("cobro.ask", { client, month: month(q.row.month) }),
          why: t("cobro.why", { plan: q.row.plan.name, amount: money(q.row.plan.amount, q.row.plan.currency) }),
          choices: [{
            label: t("cobro.yes"),
            run: async () => {
              const amount = await amountToCollect(q.row);
              if (amount === null) toast.error(t("cobro.noRate"));
              else await actions.paid(q, client, amount, t("cobro.saved", { amount: money(amount) }));
            },
          }],
        };
      case "propuesta":
        return {
          text: t("propuesta.ask", { client, plan: q.plan.name }),
          why: t("propuesta.why", { amount: money(q.plan.amount, q.plan.currency), month: month(q.plan.starts_on) }),
          choices: [{ label: t("propuesta.yes"), run: () => actions.accepted(q) }],
          edit: true,
        };
      case "factura": {
        const months = new Intl.ListFormat(locale).format(q.rows.map((r) => month(r.month)));
        return {
          text: t("factura.ask", { client, months, count: q.rows.length }),
          why: t("factura.why"),
          choices: [
            { label: t("factura.add"), run: () => setInvoicing(true) },
            { label: t("factura.todo"), run: () => actions.invoiceToDo(q, t("factura.item", { client, months, count: q.rows.length })) },
            { label: t("factura.none", { count: q.rows.length }), run: () => actions.noInvoice(q) },
          ],
        };
      }
      case "facturado":
        return {
          text: t("facturado.ask", { client }),
          why: t("facturado.why"),
          choices: [
            { label: t("facturado.yes"), run: () => actions.invoiced(q, true) },
            { label: t("facturado.no"), run: () => actions.invoiced(q, false) },
          ],
        };
      case "fin":
        return {
          text: t("fin.ask", { client, plan: q.plan.name }),
          why: t("fin.why"),
          choices: [
            ...endChoices(q.plan.starts_on, today).map((end) => ({ label: month(end), run: () => actions.endsOn(q, end) })),
            { label: t("fin.open"), run: () => actions.settle(q, "sin-fecha") },
          ],
          edit: true,
        };
      case "gasto":
        return {
          text: t("gasto.ask", { name: q.expense.label, amount: money(q.expense.amount, q.expense.currency) }),
          why: t("gasto.why"),
          choices: [{ label: t("gasto.yes"), run: () => actions.expenseOk(q) }],
          edit: true,
        };
      case "cliente":
        return {
          text: t("cliente.ask", { client }),
          why: t("cliente.why", { title: q.item.title, days: q.days }),
          choices: [{ label: t("cliente.yes"), run: () => actions.arrived(q) }],
        };
    }
  };
  const { text, why, choices, edit } = describe();

  const pick = async (choice: Choice) => {
    setBusy(true);
    await choice.run();
    setBusy(false);
  };
  const notYet = q.kind === "cobro" || q.kind === "propuesta" || q.kind === "cliente";

  return (
    <li className="flex items-start gap-2.5 py-3">
      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-muted-foreground" style={{ backgroundColor: brand?.color }} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="text-sm">
          <p className="font-medium text-foreground">{text}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">{why}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {choices.map((c) => (
            <Button key={c.label} size="sm" variant="outline" disabled={busy} onClick={() => void pick(c)}>
              {c.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void pick({ label: "", run: () => actions.later(q) })}>
            {notYet ? t("notYet") : t("later")}
          </Button>
          {edit ? (
            <Link href="/marcas/finanzas" className="px-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
              {t("other")}
            </Link>
          ) : null}
          {busy ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" /> : null}
        </div>
      </div>
      {q.kind === "factura" && invoicing ? (
        <InvoiceDialog
          brandId={q.rows[0].plan.brand_id}
          clientName={client}
          month={q.rows[0].month}
          amount={q.rows[0].payment?.amount_ars ?? q.rows[0].expected ?? 0}
          today={today}
          onSave={actions.addInvoice}
          onClose={() => setInvoicing(false)}
        />
      ) : null}
    </li>
  );
}
