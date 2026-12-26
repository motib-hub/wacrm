"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DATE_KINDS, type AgendaDate, type AgendaEntry, type DateKind } from "@/lib/marcas/agenda/types";
import { argentinaDate } from "@/lib/marcas/instagram/tally";
import { monthLabel, monthOf } from "@/lib/marcas/months";
import { SELECT_CLASS } from "../funnel/capture-box";
import { MarcasSectionHeader } from "../section-header";
import { useMarcasWorkspace } from "../use-marcas-workspace";
import { AgendaRow } from "./agenda-row";
import { DateDialog } from "./date-dialog";
import { useAgenda } from "./use-agenda";

/** /marcas/agenda — every date the hub knows about, in one line of time. */
export function AgendaPage() {
  const t = useTranslations("Marcas");
  const locale = useLocale();
  const [today] = useState(() => argentinaDate(new Date()));
  const { brands, error: brandsError } = useMarcasWorkspace(true);
  const { entries, error: agendaError, actions } = useAgenda(today);
  const [kind, setKind] = useState<DateKind | "all">("all");
  const [brandId, setBrandId] = useState("");
  const [editing, setEditing] = useState<AgendaDate | "new" | null>(null);

  const brandsById = useMemo(() => new Map((brands ?? []).map((b) => [b.id, b])), [brands]);
  const groups = useMemo(() => {
    const out = new Map<string, AgendaEntry[]>();
    for (const e of entries ?? []) {
      if ((kind !== "all" && e.kind !== kind) || (brandId && e.brandId !== brandId)) continue;
      const key = e.late ? "late" : monthOf(e.date);
      out.set(key, [...(out.get(key) ?? []), e]);
    }
    return [...out];
  }, [entries, kind, brandId]);
  const error = brandsError ?? agendaError;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <MarcasSectionHeader />
      {error ? <p className="text-sm text-destructive">{t("loadError", { message: error })}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {(["all", ...DATE_KINDS] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            aria-pressed={kind === k}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              kind === k ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`agenda.kind.${k}`)}
          </button>
        ))}
        <select value={brandId} onChange={(e) => setBrandId(e.target.value)} aria-label={t("funnel.brand")} className={cn(SELECT_CLASS, "sm:ml-auto")}>
          <option value="">{t("funnel.allBrands")}</option>
          {(brands ?? []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <Button size="sm" className="h-9" onClick={() => setEditing("new")}>
          <Plus className="size-4" />
          {t("agenda.add")}
        </Button>
      </div>

      {!entries ? (
        error ? null : <Loader2 className="mx-auto my-10 size-5 animate-spin text-muted-foreground" />
      ) : groups.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("agenda.empty")}</p>
      ) : (
        groups.map(([key, list]) => (
          <section key={key} className="flex flex-col gap-2">
            <h2 className={cn("text-sm font-semibold first-letter:uppercase", key === "late" ? "text-destructive" : "text-foreground")}>
              {key === "late" ? t("agenda.late") : monthLabel(key, locale)}
            </h2>
            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card px-4 py-1">
              {list.map((e) => (
                <AgendaRow
                  key={e.key}
                  entry={e}
                  brand={e.brandId ? brandsById.get(e.brandId) : undefined}
                  onComplete={actions.complete}
                  onEdit={e.row ? () => setEditing(e.row!) : undefined}
                />
              ))}
            </ul>
          </section>
        ))
      )}
      <p className="text-xs text-muted-foreground">{t("agenda.hint")}</p>
      {editing ? (
        <DateDialog date={editing === "new" ? null : editing} brands={brands ?? []} today={today} actions={actions} onClose={() => setEditing(null)} />
      ) : null}
    </div>
  );
}
