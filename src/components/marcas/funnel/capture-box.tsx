"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ITEM_OWNERS, type ItemOwner, type NewFunnelItem } from "@/lib/marcas/funnel/types";
import type { MarcasBrand } from "@/lib/marcas/types";

export const SELECT_CLASS = "h-9 min-w-0 rounded-md border border-border bg-muted px-2 text-sm text-foreground";

/** The database's limit for a title; the rest goes to the detail. */
const TITLE_MAX = 300;

/** First line (or as much as fits) is the title; the whole text is kept. */
export function splitCapture(text: string): Pick<NewFunnelItem, "title" | "detail"> {
  const clean = text.trim();
  const firstLine = clean.split("\n")[0].trim();
  const title = firstLine.length > TITLE_MAX ? `${firstLine.slice(0, TITLE_MAX - 1)}…` : firstLine;
  return { title, detail: title === clean ? null : clean.slice(0, 4000) };
}

/**
 * Where anything goes before it gets forgotten. A plain textarea on
 * purpose: on a phone, the keyboard's own microphone dictates into it.
 */
export function CaptureBox({
  brands,
  ownerLabels,
  onAdd,
}: {
  brands: MarcasBrand[];
  ownerLabels: Record<ItemOwner, string>;
  onAdd: (item: NewFunnelItem) => Promise<boolean>;
}) {
  const t = useTranslations("Marcas.funnel");
  const [text, setText] = useState("");
  const [brandId, setBrandId] = useState("");
  const [owner, setOwner] = useState<ItemOwner>("admin");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!text.trim() || saving) return;
    setSaving(true);
    if (await onAdd({ ...splitCapture(text), brand_id: brandId || null, owner })) setText("");
    setSaving(false);
  };

  return (
    <form
      className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
        }}
        rows={2}
        aria-label={t("capture")}
        placeholder={t("capturePlaceholder")}
        // 16px keeps iOS from zooming in on focus.
        className="w-full resize-y rounded-md border border-border bg-muted px-3 py-2 text-base text-foreground placeholder:text-muted-foreground sm:text-sm"
      />
      <div className="flex flex-wrap items-center gap-2">
        <select value={brandId} onChange={(e) => setBrandId(e.target.value)} aria-label={t("brand")} className={SELECT_CLASS}>
          <option value="">{t("noBrand")}</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select value={owner} onChange={(e) => setOwner(e.target.value as ItemOwner)} aria-label={t("ownerLabel")} className={SELECT_CLASS}>
          {ITEM_OWNERS.map((o) => (
            <option key={o} value={o}>
              {ownerLabels[o]}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" className="ml-auto h-9" disabled={!text.trim() || saving}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          {t("add")}
        </Button>
      </div>
    </form>
  );
}
