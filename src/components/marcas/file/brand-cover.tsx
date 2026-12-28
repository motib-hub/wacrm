"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchCovers } from "@/lib/marcas/file/api";
import type { MarcasBrand } from "@/lib/marcas/types";
import { cn } from "@/lib/utils";

const NONE = new Map<string, string>();

/** Covers by brand. Decoration: if they don't load, the page works without them. */
export function useCovers(brandId?: string): Map<string, string> {
  const [covers, setCovers] = useState(NONE);
  useEffect(() => {
    let cancelled = false;
    fetchCovers(createClient(), brandId)
      .then((found) => !cancelled && setCovers(found))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [brandId]);
  return covers;
}

/** The brand's photo with its logo; without one, its name on its color. */
export function BrandCover({ brand, image, className }: { brand: MarcasBrand; image?: string; className?: string }) {
  if (image) {
    // The name is always written next to it, so the picture stays silent.
    // eslint-disable-next-line @next/next/no-img-element -- a data URI: nothing for next/image to optimize
    return <img src={image} alt="" className={cn("w-full object-cover", className)} />;
  }
  return (
    <span aria-hidden className={cn("flex w-full items-center justify-center px-4", className)} style={{ background: brand.color }}>
      <span className="truncate rounded bg-black/45 px-3 py-1 text-lg font-semibold text-white">{brand.name}</span>
    </span>
  );
}
