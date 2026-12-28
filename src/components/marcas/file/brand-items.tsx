"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { itemsOf } from "@/lib/marcas/file/rules";
import { fetchOpenItems } from "@/lib/marcas/funnel/api";
import { compareItems } from "@/lib/marcas/funnel/rules";
import { ITEM_OWNERS, type FunnelItem, type ItemOwner } from "@/lib/marcas/funnel/types";
import { argentinaDate } from "@/lib/marcas/instagram/tally";
import type { MarcasBrand } from "@/lib/marcas/types";
import { cn } from "@/lib/utils";
import { shortDate } from "./brand-grid";
import { Panel, ROW } from "./panel";

const FIRST = 5;

/** What is pending with this brand, by who has to move it. Solved in Pendientes. */
export function BrandItems({ brand }: { brand: MarcasBrand }) {
  const t = useTranslations("Marcas");
  const locale = useLocale();
  const today = argentinaDate(new Date());
  const [items, setItems] = useState<FunnelItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<ItemOwner | null>(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchOpenItems(createClient())
      .then((found) => !cancelled && setItems(found))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : String(err)));
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p className="text-sm text-destructive">{t("loadError", { message: error })}</p>;
  if (!items) return null;

  const owners = ITEM_OWNERS.map((o) => ({ owner: o, list: itemsOf(items, brand.id, o).sort(compareItems(today)) })).filter((o) => o.list.length > 0);
  const current = owners.find((o) => o.owner === picked) ?? owners[0];
  if (!current) {
    return (
      <Panel title={t("file.items")}>
        <p className="text-sm text-muted-foreground">{t("file.noItems")}</p>
      </Panel>
    );
  }
  const { owner, list } = current;

  async function copy() {
    try {
      await navigator.clipboard.writeText(list.map((i) => `- ${i.title}`).join("\n"));
      toast.success(t("file.copied"));
    } catch {
      toast.error(t("file.copyFailed"));
    }
  }

  return (
    <Panel title={t("file.items")}>
      <div className="flex flex-wrap gap-1.5">
        {owners.map((o) => (
          <button
            key={o.owner}
            type="button"
            aria-pressed={o.owner === owner}
            onClick={() => {
              setPicked(o.owner);
              setAll(false);
            }}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm transition-colors",
              o.owner === owner ? "border-primary/60 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`file.owner.${o.owner}`)} <span className="tabular-nums">{o.list.length}</span>
          </button>
        ))}
      </div>
      <ul className="divide-y divide-border">
        {(all ? list : list.slice(0, FIRST)).map((i) => (
          <li key={i.id} className={ROW}>
            <span className="min-w-0 text-foreground">{i.title}</span>
            {i.due_date ? (
              <span className={cn("shrink-0 text-xs leading-5 tabular-nums", i.due_date < today ? "font-medium text-destructive" : "text-muted-foreground")}>
                {shortDate(i.due_date, locale)}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        {list.length > FIRST ? (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="rounded-md py-1 text-sm text-primary hover:underline">
            {all ? t("file.less") : t("file.more", { count: list.length - FIRST })}
          </button>
        ) : null}
        {owner === "cliente" ? (
          <Button variant="outline" size="sm" onClick={() => void copy()}>
            <Copy className="size-3.5" />
            {t("file.copyList")}
          </Button>
        ) : null}
      </div>
    </Panel>
  );
}
