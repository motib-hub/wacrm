"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { FinanceSettings } from "@/lib/marcas/finance/types";
import { AreaField } from "../fields";

/** Where clients pay: closes every charge message. */
export function PaymentDetails({ value, onSave }: { value: string | null; onSave: (patch: Partial<FinanceSettings>) => Promise<boolean> }) {
  const t = useTranslations("Marcas.finance");
  const [text, setText] = useState(value ?? "");
  const changed = (text.trim() || null) !== value;

  return (
    <section className="flex max-w-lg flex-col gap-2">
      <AreaField label={t("paymentDetails")} hint={t("paymentDetailsHint")} value={text} onChange={setText} maxLength={1000} />
      {changed ? (
        <Button size="sm" className="w-fit" onClick={() => void onSave({ payment_details: text.trim() || null })}>
          {t("saveDetails")}
        </Button>
      ) : null}
    </section>
  );
}
