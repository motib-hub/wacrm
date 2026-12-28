"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { agendaNotices } from "@/lib/marcas/agenda/rules";
import type { MarcasBrand } from "@/lib/marcas/types";
import { AgendaRow } from "./agenda-row";
import { useAgenda } from "./use-agenda";

/**
 * The summary's window into the agenda (admins): only what is already
 * time to act on. Renders nothing when there is nothing, so a quiet week
 * stays quiet.
 */
export function AgendaNotices({ brandsById, today }: { brandsById: Map<string, MarcasBrand>; today: string }) {
  const t = useTranslations("Marcas.agenda");
  const { entries, actions } = useAgenda(today);
  // What is left to collect is asked client by client, right above (questions/).
  const notices = agendaNotices(entries ?? []).filter((e) => e.origin !== "cobros");
  if (notices.length === 0) return null;

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{t("noticesTitle")}</h2>
        <Link href="/marcas/agenda" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          {t("seeAll")}
          <ArrowRight className="size-3" />
        </Link>
      </div>
      <ul className="flex flex-col divide-y divide-border">
        {notices.map((e) => (
          <AgendaRow key={e.key} entry={e} brand={e.brandId ? brandsById.get(e.brandId) : undefined} onComplete={actions.complete} />
        ))}
      </ul>
    </section>
  );
}
