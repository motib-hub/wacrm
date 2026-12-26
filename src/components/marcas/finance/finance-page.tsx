"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { argentinaDate } from "@/lib/marcas/instagram/tally";
import { MarcasSectionHeader } from "../section-header";
import { useMarcasWorkspace } from "../use-marcas-workspace";
import { MonthView } from "./month-view";
import { PlansView } from "./plans-view";
import { useFinance } from "./use-finance";
import { YearView } from "./year-view";

const VIEWS = ["month", "year", "plans"] as const;
type View = (typeof VIEWS)[number];

/** /marcas/finanzas — the month to act on, the year to compare, the plans behind both. */
export function FinancePage() {
  const t = useTranslations("Marcas");
  const { brands, error: brandsError } = useMarcasWorkspace(true);
  const { data, error: dataError, actions } = useFinance();
  const [view, setView] = useState<View>("month");
  const [today] = useState(() => argentinaDate(new Date()));
  const brandsById = useMemo(() => new Map((brands ?? []).map((b) => [b.id, b])), [brands]);
  const error = brandsError ?? dataError;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <MarcasSectionHeader />
      {error ? <p className="text-sm text-destructive">{t("loadError", { message: error })}</p> : null}
      <div className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            aria-pressed={view === v}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              view === v ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`finance.view.${v}`)}
          </button>
        ))}
      </div>
      {!data || !brands ? (
        error ? null : <Loader2 className="mx-auto my-10 size-5 animate-spin text-muted-foreground" />
      ) : view === "month" ? (
        <MonthView data={data} brandsById={brandsById} today={today} actions={actions} />
      ) : view === "year" ? (
        <YearView data={data} brandsById={brandsById} today={today} actions={actions} />
      ) : (
        <PlansView data={data} brands={brands} brandsById={brandsById} today={today} actions={actions} />
      )}
    </div>
  );
}
