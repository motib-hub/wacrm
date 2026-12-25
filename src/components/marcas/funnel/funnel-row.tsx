"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ITEM_OWNERS, type FunnelItem, type FunnelItemPatch, type ItemOwner } from "@/lib/marcas/funnel/types";
import type { MarcasBrand } from "@/lib/marcas/types";
import { dayLabel } from "../content/content-style";
import { SELECT_CLASS } from "./capture-box";

/**
 * One pending thing. Closed it is a line with a "done" button; open it
 * offers the only three ways out — do it, give it a date, drop it — plus
 * who has to move it.
 */
export function FunnelRow({
  item,
  brand,
  today,
  ownerLabels,
  canEdit = true,
  canReassign,
  onUpdate,
}: {
  item: FunnelItem;
  brand: MarcasBrand | undefined;
  today: string;
  ownerLabels: Record<ItemOwner, string>;
  /** False for something the team handed to someone else: it only follows it. */
  canEdit?: boolean;
  canReassign: boolean;
  onUpdate: (item: FunnelItem, patch: FunnelItemPatch) => void;
}) {
  const t = useTranslations("Marcas.funnel");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const late = item.due_date !== null && item.due_date < today;

  return (
    <li className="flex flex-col gap-2 py-2.5">
      <div className="flex items-start gap-2">
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => onUpdate(item, { status: "hecho" })}
          aria-label={t("done")}
          title={t("done")}
          className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-transparent transition-colors hover:border-primary hover:text-primary focus-visible:text-primary disabled:pointer-events-none disabled:opacity-40"
        >
          <Check className="size-3.5" />
        </button>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-1 items-start gap-2 text-left">
          <span className="min-w-0 flex-1">
            <span className={cn("block text-sm text-foreground", !open && "line-clamp-2")}>
              {item.priority === 1 ? <Star aria-label={t("priority")} className="mr-1 inline size-3.5 fill-amber-400 text-amber-400" /> : null}
              {item.title}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              {brand ? (
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full" style={{ backgroundColor: brand.color }} />
                  {brand.name}
                </span>
              ) : null}
              <span>{ownerLabels[item.owner]}</span>
              {item.due_date ? (
                <span className={cn(late && "font-medium text-destructive")}>{dayLabel(item.due_date, locale)}</span>
              ) : null}
            </span>
          </span>
          <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
      </div>

      {open ? (
        <div className="flex flex-col gap-2 pl-8">
          {item.detail ? (
            <p className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
          ) : null}
          <div className={cn("flex flex-wrap items-center gap-2", !canEdit && "hidden")}>
            {canReassign ? (
              <select
                value={item.owner}
                onChange={(e) => onUpdate(item, { owner: e.target.value as ItemOwner })}
                aria-label={t("ownerLabel")}
                className={SELECT_CLASS}
              >
                {ITEM_OWNERS.map((o) => (
                  <option key={o} value={o}>
                    {ownerLabels[o]}
                  </option>
                ))}
              </select>
            ) : null}
            <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              {t("schedule")}
              <input
                type="date"
                value={item.due_date ?? ""}
                onChange={(e) =>
                  onUpdate(item, { due_date: e.target.value || null, status: e.target.value > today ? "agendado" : "abierto" })
                }
                className={SELECT_CLASS}
              />
            </label>
            <Button variant="ghost" size="sm" onClick={() => onUpdate(item, { priority: item.priority === 1 ? 2 : 1 })}>
              <Star className="size-3.5" />
              {item.priority === 1 ? t("unprioritize") : t("prioritize")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onUpdate(item, { status: "descartado" })}>
              <X className="size-3.5" />
              {t("drop")}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}
