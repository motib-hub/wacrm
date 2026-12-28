"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { argentinaDate } from "@/lib/marcas/instagram/tally";
import { cn } from "@/lib/utils";
import { useEntryTitle } from "../agenda/agenda-row";
import { useAgenda } from "../agenda/use-agenda";
import { shortDate } from "./brand-grid";
import { Panel, ROW } from "./panel";

const SHOWN = 4;

/** What the agenda has for this brand. Pending items are left out: they are listed above. */
export function BrandDates({ brandId }: { brandId: string }) {
  const t = useTranslations("Marcas");
  const locale = useLocale();
  const title = useEntryTitle();
  const today = argentinaDate(new Date());
  const { entries, error } = useAgenda(today);
  if (error) return <p className="text-sm text-destructive">{t("loadError", { message: error })}</p>;
  const list = (entries ?? []).filter((e) => e.brandId === brandId && e.origin !== "pendiente").slice(0, SHOWN);
  if (list.length === 0) return null;
  return (
    <Panel title={t("file.dates")}>
      <ul className="divide-y divide-border">
        {list.map((e) => (
          <li key={e.key} className={ROW}>
            <span className="min-w-0 text-foreground">{title(e)}</span>
            <span className={cn("shrink-0 text-xs leading-5 tabular-nums", e.date < today ? "font-medium text-destructive" : "text-muted-foreground")}>
              {shortDate(e.date, locale)}
            </span>
          </li>
        ))}
      </ul>
      <Link href="/marcas/agenda" className="w-fit rounded-md py-1 text-sm text-primary hover:underline">
        {t("file.goAgenda")}
      </Link>
    </Panel>
  );
}
