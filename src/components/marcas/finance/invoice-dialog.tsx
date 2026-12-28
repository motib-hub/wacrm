"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { InvoiceInput } from "@/lib/marcas/finance/types";
import { firstDay, monthLabel } from "@/lib/marcas/months";
import { NumberField, TextField, parseAmount } from "../fields";
import { FormDialog } from "../form-dialog";

/** Writes down an invoice already issued in ARCA; it doesn't issue it. */
export function InvoiceDialog({
  brandId,
  clientName,
  month,
  amount: suggested,
  today,
  onSave,
  onClose,
}: {
  brandId: string;
  clientName: string;
  month: string;
  amount: number;
  today: string;
  onSave: (invoice: InvoiceInput) => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useTranslations("Marcas.finance");
  const locale = useLocale();
  const [number, setNumber] = useState("");
  const [amount, setAmount] = useState(String(suggested));
  const [issuedOn, setIssuedOn] = useState(today);
  const value = parseAmount(amount);
  const parsedNumber = parseAmount(number);

  return (
    <FormDialog
      title={t("invoiceTitle", { client: clientName, month: monthLabel(month, locale) })}
      canSave={value !== null && Boolean(issuedOn) && (parsedNumber === null || (Number.isInteger(parsedNumber) && parsedNumber > 0))}
      onClose={onClose}
      onSave={() =>
        onSave({
          brand_id: brandId, client_name: clientName, number: parsedNumber, month: firstDay(month),
          issued_on: issuedOn, amount_ars: value!, refund: false, note: null,
        })
      }
    >
      <p className="text-sm text-muted-foreground">{t("invoiceHint")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <NumberField label={t("invoiceNumber")} value={number} onChange={setNumber} />
        <NumberField label={t("amountArs")} value={amount} onChange={setAmount} />
        <TextField type="date" label={t("issuedOn")} value={issuedOn} onChange={setIssuedOn} />
      </div>
    </FormDialog>
  );
}
