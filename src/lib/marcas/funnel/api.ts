import type { SupabaseClient } from '@supabase/supabase-js';
import { ITEM_COLUMNS, type FunnelItem, type FunnelItemPatch, type NewFunnelItem, type SignalStatus } from './types';

/** Data access with the caller's session: RLS (074_motib_funnel) decides. */

function unwrap<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export async function fetchOpenItems(db: SupabaseClient): Promise<FunnelItem[]> {
  return unwrap(await db.from('marcas_items').select(ITEM_COLUMNS).in('status', ['abierto', 'agendado']).limit(1000));
}

export async function createItem(db: SupabaseClient, item: NewFunnelItem): Promise<FunnelItem> {
  const rows = unwrap<FunnelItem[]>(
    await db.from('marcas_items').insert({ ...item, title: item.title.trim() }).select(ITEM_COLUMNS),
  );
  return rows[0];
}

export async function updateItem(db: SupabaseClient, id: string, patch: FunnelItemPatch): Promise<FunnelItem> {
  const rows = unwrap<FunnelItem[]>(await db.from('marcas_items').update(patch).eq('id', id).select(ITEM_COLUMNS));
  if (!rows[0]) throw new Error('not found');
  return rows[0];
}

export async function fetchSignals(db: SupabaseClient): Promise<SignalStatus[]> {
  return unwrap(await db.rpc('marcas_signal_status'));
}

/** "Done today", for a rhythm nobody can measure automatically. */
export async function markSignal(db: SupabaseClient, id: string): Promise<void> {
  const at = new Date().toISOString();
  unwrap(await db.from('marcas_signals').update({ last_at: at, alert: null, updated_at: at }).eq('id', id));
}
