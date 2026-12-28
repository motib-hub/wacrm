import type { ChargeRow } from '../finance/rules';
import type { Expense, Plan } from '../finance/types';
import type { FunnelItem } from '../funnel/types';

/**
 * "The app asks you" (fork-only, 074_motib_questions): gaps the hub finds
 * by crossing what it already knows, each answered with one tap.
 */

/** An answer that leaves no trace in the data it is about. */
export interface Answer {
  key: string;
  answer: string;
  /** null = settled, never asked again. */
  ask_again_on: string | null;
}

export type Question = {
  /** For lists; `keys` are what an answer is stored under. */
  id: string;
  keys: string[];
  brandId: string | null;
} & (
  | { kind: 'cobro'; row: ChargeRow }
  | { kind: 'propuesta'; plan: Plan }
  | { kind: 'factura'; rows: ChargeRow[] }
  | { kind: 'facturado'; plans: Plan[] }
  | { kind: 'fin'; plan: Plan }
  | { kind: 'gasto'; expense: Expense }
  | { kind: 'cliente'; item: FunnelItem; days: number }
);

export type QuestionKind = Question['kind'];
export type QuestionOf<K extends QuestionKind> = Extract<Question, { kind: K }>;
