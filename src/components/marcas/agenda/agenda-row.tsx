"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Check, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AgendaEntry, AgendaOrigin } from "@/lib/marcas/agenda/types";
import { monthLabel } from "@/lib/marcas/months";
import type { MarcasBrand } from "@/lib/marcas/types";
import { dayLabel } from "../content/content-style";
import type { AgendaActions } from "./use-agenda";

/** An entry's title in words, for whoever lists agenda entries. */
export function useEntryTitle(): (entry: AgendaEntry) => string {
  const t = useTranslations("Marcas.agenda");
  const locale = useLocale();
  return ({ origin, title, month, count }) =>
    origin === "cobros"
      ? t("title.cobros", { month: monthLabel(month!, locale), count: count ?? 1 })
      : origin === "renovacion" || origin === "ajuste" || origin === "cola"
        ? t(`title.${origin}`, { name: title })
        : title;
}

/** Where a derived entry is solved; a typed date is solved right here. */
const SOLVED_AT: Record<Exclude<AgendaOrigin, "fecha">, string> = {
  pendiente: "/marcas/pendientes",
  cola: "/marcas/resumen",
  renovacion: "/marcas/finanzas",
  ajuste: "/marcas/finanzas",
  cobros: "/marcas/finanzas",
};

export function AgendaRow({
  entry,
  brand,
  onComplete,
  onEdit,
}: {
  entry: AgendaEntry;
  brand: MarcasBrand | undefined;
  onComplete: AgendaActions["complete"];
  onEdit?: () => void;
}) {
  const t = useTranslations("Marcas.agenda");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const { origin, row } = entry;
  const title = useEntryTitle()(entry);

  return (
    <li className="flex items-start gap-2.5 py-2.5">
      <span className={cn("w-16 shrink-0 pt-0.5 text-xs tabular-nums", entry.late ? "font-medium text-destructive" : "text-muted-foreground")}>
        {dayLabel(entry.date, locale)}
      </span>
      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-muted-foreground" style={{ backgroundColor: brand?.color }} />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block text-foreground">{title}</span>
        <span className="block text-xs text-muted-foreground">
          {[brand?.name, entry.detail, row && row.repeats !== "no" ? t(`repeats.${row.repeats}`) : null].filter(Boolean).join(" · ")}
        </span>
      </span>
      {row ? (
        <span className="flex shrink-0 gap-1">
          <Button
            variant="outline"
            size="icon"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onComplete(row);
              setBusy(false);
            }}
            aria-label={t("done", { title: entry.title })}
            title={t("doneShort")}
          >
            <Check className="size-3.5" />
          </Button>
          {onEdit ? (
            <Button variant="ghost" size="icon" onClick={onEdit} aria-label={t("edit", { title: entry.title })}>
              <Pencil className="size-3.5" />
            </Button>
          ) : null}
        </span>
      ) : origin !== "fecha" ? (
        <Link href={SOLVED_AT[origin]} className="shrink-0 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground">
          {t("go")}
        </Link>
      ) : null}
    </li>
  );
}
