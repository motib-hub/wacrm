import type { SupabaseClient } from '@supabase/supabase-js';
import type { BrandEntry } from './types';

/** Data access with the caller's session: RLS (074_motib_brand_file) decides. */

function unwrap<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

/** Cover images by brand; one brand's when `brandId` is set. */
export async function fetchCovers(db: SupabaseClient, brandId?: string): Promise<Map<string, string>> {
  let query = db.from('marcas_brand_covers').select('brand_id, image');
  if (brandId) query = query.eq('brand_id', brandId);
  return new Map(unwrap<{ brand_id: string; image: string }[]>(await query).map((c) => [c.brand_id, c.image]));
}

export async function fetchEntries(db: SupabaseClient, brandId: string): Promise<BrandEntry[]> {
  return unwrap(
    await db
      .from('marcas_brand_entries')
      .select('id, brand_id, kind, title, detail, url, state, checked_on')
      .eq('brand_id', brandId)
      .order('sort_order')
      .order('title'),
  );
}
