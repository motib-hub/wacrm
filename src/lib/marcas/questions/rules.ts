import { missingInvoices, planStage, unpaidRows } from '../finance/rules';
import type { ChargeRow } from '../finance/rules';
import type { FinanceData } from '../finance/types';
import { isActive } from '../funnel/rules';
import type { FunnelItem } from '../funnel/types';
import { shiftDate } from '../instagram/tally';
import { firstDay, monthOf, shiftMonth } from '../months';
import type { Answer, Question, QuestionKind } from './types';

/**
 * What the hub asks (pure; questions.test.ts). A question exists because
 * something is missing or doesn't add up, and goes away when it is fixed,
 * here or anywhere else. Nothing is asked before its answer can be known.
 */

/** Clients pay and get their invoice from the 1st to the 10th. */
const ASK_FROM_DAY = 8;
/** How long before it starts a proposal is worth a yes or no. */
const PROPOSAL_NOTICE = 15;
/** Days a client gets before the hub asks whether they answered. */
export const CLIENT_DAYS = 14;

/** Days until it is asked again after "not yet" or "later". */
export const SNOOZE_DAYS: Record<QuestionKind, number> = {
  cobro: 3, propuesta: 7, factura: 15, facturado: 15, fin: 15, gasto: 15, cliente: 7,
};

export const invoiceKey = (brandId: string, month: string): string => `factura:${brandId}:${month}`;
/** The answer that settles a month without an invoice. */
export const NO_INVOICE = 'sin-factura';

/** Finance data with the months already said to have no invoice, so every screen stops flagging them. */
export function withWaivedInvoices(finance: FinanceData, answers: Answer[]): FinanceData {
  return { ...finance, waivedInvoices: answers.filter((a) => a.answer === NO_INVOICE).map((a) => a.key.replace(/^factura:/, '')) };
}

function byBrand<T>(list: T[], brandOf: (x: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const x of list) out.set(brandOf(x), [...(out.get(brandOf(x)) ?? []), x]);
  return out;
}

export interface QuestionSources {
  finance: FinanceData;
  items: FunnelItem[];
  answers: Answer[];
}

/** Money first, oldest first; what waits on a client goes last. */
export function openQuestions({ finance: raw, items, answers }: QuestionSources, today: string, now: Date): Question[] {
  const finance = withWaivedInvoices(raw, answers);
  const month = monthOf(today);
  const quiet = new Set(answers.filter((a) => a.ask_again_on === null || a.ask_again_on > today).map((a) => a.key));
  const due = (r: ChargeRow) => r.month < month || Number(today.slice(8, 10)) >= ASK_FROM_DAY;
  const out: Question[] = [];
  const ask = (q: Question) => {
    if (!q.keys.some((k) => quiet.has(k))) out.push(q);
  };

  for (const row of unpaidRows(finance, month).filter(due)) {
    const key = `cobro:${row.plan.id}:${row.month}`;
    ask({ kind: 'cobro', id: key, keys: [key], brandId: row.plan.brand_id, row });
  }

  for (const plan of finance.plans) {
    if (planStage(plan, month) !== 'propuesto' || plan.starts_on > shiftDate(today, PROPOSAL_NOTICE)) continue;
    const key = `propuesta:${plan.id}`;
    ask({ kind: 'propuesta', id: key, keys: [key], brandId: plan.brand_id, plan });
  }

  // One question per client, whatever the months: they are answered together.
  const missing = missingInvoices(finance, month).filter((r) => due(r) && !quiet.has(invoiceKey(r.plan.brand_id, r.month)));
  for (const [brandId, rows] of byBrand(missing, (r) => r.plan.brand_id)) {
    const perMonth = [...new Map(rows.map((r) => [r.month, r])).values()];
    out.push({ kind: 'factura', id: `factura:${brandId}`, keys: perMonth.map((r) => invoiceKey(brandId, r.month)), brandId, rows: perMonth });
  }

  const running = finance.plans.filter((p) => p.status === 'acordado' && ['vigente', 'futuro'].includes(planStage(p, month)));
  for (const [brandId, plans] of byBrand(running.filter((p) => p.invoiced === null), (p) => p.brand_id)) {
    const key = `facturado:${brandId}`;
    ask({ kind: 'facturado', id: key, keys: [key], brandId, plans });
  }

  for (const plan of running.filter((p) => p.kind === 'mensual' && p.ends_on === null)) {
    const key = `fin:${plan.id}`;
    ask({ kind: 'fin', id: key, keys: [key], brandId: plan.brand_id, plan });
  }

  for (const expense of finance.expenses) {
    if (expense.confirmed || (expense.ends_on && monthOf(expense.ends_on) < month)) continue;
    const key = `gasto:${expense.id}`;
    ask({ kind: 'gasto', id: key, keys: [key], brandId: null, expense });
  }

  // The longest wait of each client, one at a time: a list of ten is not a question.
  const daysOf = (i: FunnelItem) => Math.floor((now.getTime() - Date.parse(i.moved_at)) / 86_400_000);
  const waiting = items
    .filter((i) => i.owner === 'cliente' && i.brand_id && isActive(i, today) && daysOf(i) >= CLIENT_DAYS && !quiet.has(`cliente:${i.id}`))
    .sort((a, b) => a.moved_at.localeCompare(b.moved_at) || a.priority - b.priority);
  for (const [brandId, [item]] of byBrand(waiting, (i) => i.brand_id!)) {
    const key = `cliente:${item.id}`;
    out.push({ kind: 'cliente', id: key, keys: [key], brandId, item, days: daysOf(item) });
  }
  return out;
}

/** Last months to offer for a plan without an end: 3, 6 or 12 months from here or from its start. */
export function endChoices(startsOn: string, today: string): string[] {
  const from = monthOf(startsOn) > monthOf(today) ? monthOf(startsOn) : monthOf(today);
  return [3, 6, 12].map((n) => firstDay(shiftMonth(from, n - 1)));
}
