import type { SupabaseClient } from '@supabase/supabase-js';
import type { Answer } from './types';

/** Data access with the caller's session: RLS (074_motib_questions) decides. */

const ANSWER_COLUMNS = 'key, answer, ask_again_on';

function unwrap<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export async function fetchAnswers(db: SupabaseClient): Promise<Answer[]> {
  return unwrap(await db.from('marcas_answers').select(ANSWER_COLUMNS).order('answered_at', { ascending: false }).limit(1000));
}

export async function saveAnswers(db: SupabaseClient, answers: Answer[]): Promise<void> {
  const answered_at = new Date().toISOString();
  unwrap(await db.from('marcas_answers').upsert(answers.map((a) => ({ ...a, answered_at }))));
}

export async function deleteAnswers(db: SupabaseClient, keys: string[]): Promise<void> {
  unwrap(await db.from('marcas_answers').delete().in('key', keys));
}
