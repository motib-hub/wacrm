"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { fetchEntries } from "@/lib/marcas/file/api";
import type { BrandEntry } from "@/lib/marcas/file/types";
import type { MarcasBrand } from "@/lib/marcas/types";
import { AccessList, DocumentList } from "./entry-lists";
import { BrandDates } from "./brand-dates";
import { BrandItems } from "./brand-items";
import { BrandMoney } from "./brand-money";

/**
 * Everything about one brand in one screen. The team sees documents and
 * accesses; what is pending, the plan and what was charged are asked for
 * only by admins (and RLS would return nothing to anybody else).
 */
export function BrandFile({ brand, isAdmin }: { brand: MarcasBrand; isAdmin: boolean }) {
  const t = useTranslations("Marcas");
  const [entries, setEntries] = useState<BrandEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchEntries(createClient(), brand.id)
      .then((found) => !cancelled && setEntries(found))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : String(err)));
    return () => {
      cancelled = true;
    };
  }, [brand.id]);

  const files = error ? (
    <p className="text-sm text-destructive">{t("loadError", { message: error })}</p>
  ) : entries ? (
    <>
      <DocumentList entries={entries} />
      <AccessList entries={entries} />
    </>
  ) : null;

  if (!isAdmin) return <div className="grid items-start gap-4 lg:grid-cols-2">{files}</div>;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <BrandItems brand={brand} />
        <BrandDates brandId={brand.id} />
        {brand.own ? null : <BrandMoney brandId={brand.id} />}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{files}</div>
    </div>
  );
}
