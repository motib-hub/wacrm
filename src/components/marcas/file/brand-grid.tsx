"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { EyeOff } from "lucide-react";
import type { openTaskCounts } from "@/lib/marcas/board";
import type { AgendaEntry } from "@/lib/marcas/agenda/types";
import { itemsOf, nextByBrand, sortByNext } from "@/lib/marcas/file/rules";
import type { FunnelItem } from "@/lib/marcas/funnel/types";
import { argentinaDate, shiftDate } from "@/lib/marcas/instagram/tally";
import type { MarcasBrand } from "@/lib/marcas/types";
import { cn } from "@/lib/utils";
import { useEntryTitle } from "../agenda/agenda-row";
import { useAgenda } from "../agenda/use-agenda";
import { BrandCover, useCovers } from "./brand-cover";

type Counts = ReturnType<typeof openTaskCounts>;

/** Every client by its cover, and the agency's own brand apart: it is not one. */
export function BrandGrid({ brands, counts, isAdmin }: { brands: MarcasBrand[]; counts: Counts; isAdmin: boolean }) {
  return isAdmin ? <AdminGrid brands={brands} counts={counts} /> : <Sections brands={brands} counts={counts} />;
}

/** Admins also see what is due and who has to move; whoever has something due first goes first. */
function AdminGrid({ brands, counts }: { brands: MarcasBrand[]; counts: Counts }) {
  const { entries, sources, error } = useAgenda(argentinaDate(new Date()));
  const t = useTranslations("Marcas");
  const next = useMemo(() => nextByBrand(entries ?? []), [entries]);
  return (
    <>
      {error ? <p className="text-sm text-destructive">{t("loadError", { message: error })}</p> : null}
      <Sections brands={sortByNext(brands, next)} counts={counts} next={entries ? next : undefined} items={sources?.items} isAdmin />
    </>
  );
}

interface SectionsProps {
  brands: MarcasBrand[];
  counts: Counts;
  next?: Map<string, AgendaEntry>;
  items?: FunnelItem[];
  isAdmin?: boolean;
}

function Sections({ brands, ...rest }: SectionsProps) {
  const t = useTranslations("Marcas.file");
  const covers = useCovers();
  const own = brands.filter((b) => b.own);
  const card = (b: MarcasBrand) => <BrandCard key={b.id} brand={b} cover={covers.get(b.id)} {...rest} />;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{brands.filter((b) => !b.own).map(card)}</div>
      {own.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-foreground">{t("ownTitle")}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{own.map(card)}</div>
        </section>
      ) : null}
    </>
  );
}

function BrandCard({ brand, cover, counts, next, items, isAdmin }: Omit<SectionsProps, "brands"> & { brand: MarcasBrand; cover?: string }) {
  const t = useTranslations("Marcas");
  const locale = useLocale();
  const entryTitle = useEntryTitle();
  const today = argentinaDate(new Date());
  const entry = next?.get(brand.id);
  const tasks = counts.get(brand.id);
  const waiting = items ? itemsOf(items, brand.id, "cliente").length : 0;
  const summary = items
    ? [t("file.forYou", { count: itemsOf(items, brand.id, "admin").length }), waiting ? t("file.fromClient", { count: waiting }) : null]
        .filter(Boolean)
        .join(" · ")
    : isAdmin
      ? "\u00a0"
      : t("openCount", { count: tasks ? tasks.hacer + tasks.curso + tasks.cliente : 0 });

  return (
    <Link
      href={`/marcas/${brand.id}`}
      className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <BrandCover brand={brand} image={cover} className="aspect-video" />
      <span className="flex flex-1 flex-col gap-0.5 p-3 sm:p-4">
        <span className="flex items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate text-base font-semibold text-foreground">{brand.name}</span>
          {isAdmin && !brand.team_visible ? (
            <span title={t("adminOnly")} className="shrink-0 text-muted-foreground">
              <EyeOff className="size-3.5" aria-hidden />
              <span className="sr-only">{t("adminOnly")}</span>
            </span>
          ) : null}
        </span>
        <span className="text-xs text-muted-foreground sm:text-sm">{summary}</span>
        {next ? (
          <span className="mt-2 border-t border-border pt-2 text-xs sm:text-sm">
            {entry ? (
              <>
                <span className={cn("mr-1.5 whitespace-nowrap font-semibold", entry.late ? "text-destructive" : entry.date <= shiftDate(today, 3) ? "text-amber-500" : "text-primary")}>
                  {shortDate(entry.date, locale)}
                </span>
                <span className="text-foreground">{entryTitle(entry)}</span>
              </>
            ) : (
              <span className="text-muted-foreground">{t("file.noDates")}</span>
            )}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

export function shortDate(iso: string, locale: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { day: "numeric", month: "short" }).replace(".", "");
}
