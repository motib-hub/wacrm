"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hasOwnRate, rateFor } from "@/lib/marcas/finance/rules";
import type { FxRate } from "@/lib/marcas/finance/types";
import { parseAmount } from "../fields";
import { fetchTodayRate } from "./use-finance";

/** The dollar this month's plans are converted with. */
export function RateControl({
  month,
  isCurrent,
  fx,
  onSave,
}: {
  month: string;
  isCurrent: boolean;
  fx: FxRate[];
  onSave: (month: string, rate: number) => Promise<boolean>;
}) {
  const t = useTranslations("Marcas.finance");
  const rate = rateFor(fx, month);
  const own = hasOwnRate(fx, month);
  const [value, setValue] = useState(rate === null ? "" : String(rate));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async (next: number | null) => {
    if (next === null || next <= 0 || (own && next === rate)) return;
    setBusy(true);
    await onSave(month, next);
    setBusy(false);
  };

  const takeToday = async () => {
    setBusy(true);
    const today = await fetchTodayRate();
    setFailed(today === null);
    if (today !== null) {
      setValue(String(today));
      await onSave(month, today);
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <label className="inline-flex items-center gap-2">
        {t(own || rate === null ? "rate" : "rateInherited")}
        <input
          type="number"
          inputMode="decimal"
          min={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={() => void save(parseAmount(value))}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="h-9 w-24 rounded-md border border-border bg-muted px-2 text-base tabular-nums text-foreground sm:text-sm"
        />
      </label>
      {isCurrent ? (
        <Button variant="outline" size="sm" onClick={() => void takeToday()} disabled={busy}>
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
          {t("rateToday")}
        </Button>
      ) : null}
      {failed ? <span className="text-xs text-destructive">{t("rateFailed")}</span> : null}
    </div>
  );
}
