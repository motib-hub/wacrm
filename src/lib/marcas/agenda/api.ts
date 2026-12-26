import type { SupabaseClient } from '@supabase/supabase-js';
import type { AgendaDate, AgendaDateInput } from './types';

/** Data access with the caller's session: RLS (074_motib_agenda) decides. */

export const DATE_COLUMNS = 'id, brand_id, title, detail, kind, due_on, notice_days, repeats, done_at';

function unwrap<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export async function fetchDates(db: SupabaseClient): Promise<AgendaDate[]> {
  return unwrap(await db.from('marcas_dates').select(DATE_COLUMNS).is('done_at', null).order('due_on').limit(500));
}

export async function createDate(db: SupabaseClient, date: AgendaDateInput): Promise<AgendaDate> {
  return unwrap<AgendaDate[]>(await db.from('marcas_dates').insert(date).select(DATE_COLUMNS))[0];
}

export async function updateDate(
  db: SupabaseClient,
  id: string,
  patch: Partial<AgendaDateInput> & { done_at?: string | null },
): Promise<AgendaDate> {
  const rows = unwrap<AgendaDate[]>(
    await db.from('marcas_dates').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).select(DATE_COLUMNS),
  );
  if (!rows[0]) throw new Error('not found');
  return rows[0];
}

export async function deleteDate(db: SupabaseClient, id: string): Promise<void> {
  unwrap(await db.from('marcas_dates').delete().eq('id', id));
}
