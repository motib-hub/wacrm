"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { compareItems, isActive, quietItems } from "@/lib/marcas/funnel/rules";
import { ITEM_OWNERS, type FunnelItem, type ItemOwner } from "@/lib/marcas/funnel/types";
import { argentinaDate } from "@/lib/marcas/instagram/tally";
import type { MarcasMember } from "@/lib/marcas/types";
import { MarcasSectionHeader } from "../section-header";
import { useMarcasWorkspace } from "../use-marcas-workspace";
import { CaptureBox, SELECT_CLASS } from "./capture-box";
import { FunnelRow } from "./funnel-row";
import { useFunnel, useOwnerLabels } from "./use-funnel";

type View = ItemOwner | "all" | "scheduled" | "quiet";

/** /marcas/pendientes — everything open, by who has to move it. */
export function FunnelPage({ member }: { member: MarcasMember }) {
  const t = useTranslations("Marcas");
  const isAdmin = member.role === "admin";
  const { brands, members, error: brandsError } = useMarcasWorkspace(true);
  const funnel = useFunnel({ withSignals: false });
  const ownerLabels = useOwnerLabels(members);
  const [view, setView] = useState<View>(isAdmin ? "admin" : "all");
  const [brandId, setBrandId] = useState("");
  const [now] = useState(() => new Date());
  const today = argentinaDate(now);

  const byView = useMemo(() => {
    const items = (funnel.items ?? []).filter((i) => !brandId || (brandId === "-" ? !i.brand_id : i.brand_id === brandId));
    const active = items.filter((i) => isActive(i, today)).sort(compareItems(today));
    const lists = { all: active, scheduled: items.filter((i) => !isActive(i, today)).sort(compareItems(today)), quiet: quietItems(items, now) } as Record<
      View,
      FunnelItem[]
    >;
    for (const owner of ITEM_OWNERS) lists[owner] = active.filter((i) => i.owner === owner);
    return lists;
  }, [funnel.items, brandId, today, now]);

  const brandsById = useMemo(() => new Map((brands ?? []).map((b) => [b.id, b])), [brands]);
  const error = brandsError ?? funnel.error;
  const views: View[] = isAdmin ? [...ITEM_OWNERS, "all", "scheduled", "quiet"] : ["all", "scheduled"];
  const viewLabel = (v: View) => (v === "all" || v === "scheduled" || v === "quiet" ? t(`funnel.view.${v}`) : ownerLabels[v]);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <MarcasSectionHeader />
      {error ? <p className="text-sm text-destructive">{t("loadError", { message: error })}</p> : null}
      <CaptureBox brands={brands ?? []} ownerLabels={ownerLabels} onAdd={funnel.add} />

      <div className="flex flex-wrap items-center gap-2">
        {views.map((v) => (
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
            {viewLabel(v)} <span className="tabular-nums opacity-70">{funnel.items ? byView[v].length : "…"}</span>
          </button>
        ))}
        <select value={brandId} onChange={(e) => setBrandId(e.target.value)} aria-label={t("funnel.brand")} className={cn(SELECT_CLASS, "sm:ml-auto")}>
          <option value="">{t("funnel.allBrands")}</option>
          <option value="-">{t("funnel.noBrand")}</option>
          {(brands ?? []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>
      {view === "quiet" ? <p className="text-xs text-muted-foreground">{t("funnel.quietHint")}</p> : null}

      {!funnel.items && !error ? (
        <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
      ) : byView[view].length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("funnel.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card px-4 py-1">
          {byView[view].map((item) => (
            <FunnelRow
              key={item.id}
              item={item}
              brand={item.brand_id ? brandsById.get(item.brand_id) : undefined}
              today={today}
              ownerLabels={ownerLabels}
              canEdit={isAdmin || item.owner === "equipo"}
              canReassign={isAdmin}
              onUpdate={funnel.update}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
