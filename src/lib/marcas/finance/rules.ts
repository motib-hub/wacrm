import { firstDay, monthOf, monthsBetween, shiftMonth } from '../months';
import type { Currency, Expense, FinanceData, FinanceSettings, FxRate, Invoice, Payment, Plan } from './types';

/**
 * The money's judgement calls (pure; finance.test.ts): the page, the
 * agenda and the morning mail all read them, so they never disagree.
 *
 * A month's price comes from the plan that covers it, never from the
 * latest one. A proposal is shown but never counted.
 */

/** The dollar for a month: its own, or the last one known before it. */
export function rateFor(fx: FxRate[], month: string): number | null {
  const known = fx.filter((r) => monthOf(r.month) <= month).sort((a, b) => b.month.localeCompare(a.month));
  return known[0]?.ars_per_usd ?? null;
}

export function hasOwnRate(fx: FxRate[], month: string): boolean {
  return fx.some((r) => monthOf(r.month) === month);
}

/** null when it is in dollars and no rate is known. */
export function toArs(amount: number, currency: Currency, rate: number | null): number | null {
  if (currency === 'ARS') return amount;
  return rate === null ? null : Math.round(amount * rate);
}

const covers = (row: { starts_on: string; ends_on: string | null }, month: string) =>
  monthOf(row.starts_on) <= month && (row.ends_on === null || monthOf(row.ends_on) >= month);

/** A project is charged once, in the month it starts. */
export function planCovers(plan: Plan, month: string): boolean {
  return plan.kind === 'proyecto' ? monthOf(plan.starts_on) === month : covers(plan, month);
}

export interface ChargeRow {
  plan: Plan;
  month: string;
  /** What should come in, in pesos; null = the dollar is missing. */
  expected: number | null;
  /** In dollars, converted with an earlier month's rate. */
  estimated: boolean;
  payment: Payment | null;
  invoices: Invoice[];
  /** It is invoiced, the month has started, no invoice is loaded and nobody said there is none. */
  missingInvoice: boolean;
  state: 'propuesto' | 'cobrado' | 'pendiente' | 'futuro';
}

/** What a client should pay in a month, crossed with what happened. */
export function chargeRows(data: FinanceData, month: string, currentMonth: string): ChargeRow[] {
  const rate = rateFor(data.fx, month);
  return data.plans
    .filter((p) => planCovers(p, month))
    .map((plan) => {
      const payment = data.payments.find((p) => p.plan_id === plan.id && monthOf(p.month) === month) ?? null;
      const invoices = data.invoices.filter((i) => !i.refund && i.brand_id === plan.brand_id && monthOf(i.month) === month);
      const proposal = plan.status === 'propuesto' && !payment;
      return {
        plan,
        month,
        expected: toArs(plan.amount, plan.currency, rate),
        estimated: plan.currency === 'USD' && !hasOwnRate(data.fx, month),
        payment,
        invoices,
        missingInvoice:
          !proposal && plan.invoiced === true && month <= currentMonth && invoices.length === 0 &&
          !data.waivedInvoices?.includes(`${plan.brand_id}:${month}`),
        state: payment ? 'cobrado' : proposal ? 'propuesto' : month > currentMonth ? 'futuro' : 'pendiente',
      } satisfies ChargeRow;
    });
}

/** Pesos that count for a row: what came in, or what should. */
export const rowAmount = (row: ChargeRow): number => row.payment?.amount_ars ?? row.expected ?? 0;

const STATE_ORDER: Record<ChargeRow['state'], number> = { pendiente: 0, futuro: 1, cobrado: 2, propuesto: 3 };

/** What needs action first, then the biggest. */
export const compareRows = (a: ChargeRow, b: ChargeRow): number =>
  STATE_ORDER[a.state] - STATE_ORDER[b.state] || rowAmount(b) - rowAmount(a);

export const expensesFor = (expenses: Expense[], month: string): Expense[] => expenses.filter((e) => covers(e, month));

export interface MonthTotals {
  /** Agreed for the month, proposals left out. */
  agreed: number;
  collected: number;
  invoiced: number;
  expenses: number;
  /** Agreed minus expenses, if everyone pays; null = no expense loaded, so nobody knows. */
  left: number | null;
  /** An amount could not be converted, or an expense is not confirmed. */
  approximate: boolean;
}

export function monthTotals(data: FinanceData, month: string, currentMonth: string): MonthTotals {
  const rows = chargeRows(data, month, currentMonth).filter((r) => r.state !== 'propuesto');
  const inMonth = data.payments.filter((p) => monthOf(p.month) === month);
  // Income without a plan (before the hub existed) was agreed and paid.
  const loose = inMonth.filter((p) => !rows.some((r) => r.payment?.id === p.id));
  const rate = rateFor(data.fx, month);
  const out = expensesFor(data.expenses, month);
  const outArs = out.map((e) => toArs(e.amount, e.currency, rate));
  const sum = (ns: (number | null)[]) => ns.reduce<number>((a, n) => a + (n ?? 0), 0);
  const agreed = sum(rows.map(rowAmount)) + sum(loose.map((p) => p.amount_ars));
  const expenses = sum(outArs);
  return {
    agreed,
    collected: sum(inMonth.map((p) => p.amount_ars)),
    invoiced: sum(data.invoices.filter((i) => !i.refund && monthOf(i.month) === month).map((i) => i.amount_ars)),
    expenses,
    left: out.length > 0 ? agreed - expenses : null,
    approximate: rows.some((r) => !r.payment && r.expected === null) || outArs.includes(null) || out.some((e) => !e.confirmed),
  };
}

function rowsUntil(data: FinanceData, currentMonth: string): ChargeRow[] {
  const first = data.plans.map((p) => monthOf(p.starts_on)).sort()[0];
  if (!first) return [];
  return monthsBetween(first, currentMonth).flatMap((m) => chargeRows(data, m, currentMonth));
}

/** Everything agreed up to this month that nobody marked as collected. */
export const unpaidRows = (data: FinanceData, currentMonth: string): ChargeRow[] =>
  rowsUntil(data, currentMonth).filter((r) => r.state === 'pendiente');

export const missingInvoices = (data: FinanceData, currentMonth: string): ChargeRow[] =>
  rowsUntil(data, currentMonth).filter((r) => r.missingInvoice);

export interface YearCell {
  month: string;
  collected: number;
  invoiced: number;
  pending: boolean;
  missingInvoice: boolean;
}

export interface YearRow {
  key: string;
  brandId: string | null;
  name: string;
  cells: YearCell[];
  total: number;
  /** Part of the year's income, 0 to 1. */
  share: number;
}

/** One line per client with what came in each month, biggest first. */
export function yearGrid(data: FinanceData, year: string, brandNames: Map<string, string>, currentMonth: string): YearRow[] {
  const months = monthsBetween(`${year}-01`, `${year}-12`);
  const byMonth = new Map(months.map((m) => [m, chargeRows(data, m, currentMonth)]));
  const clients = new Map<string, { brandId: string | null; name: string }>();
  const add = (brandId: string | null, name: string) => {
    const key = brandId ?? `x:${name}`;
    if (!clients.has(key)) clients.set(key, { brandId, name: (brandId && brandNames.get(brandId)) || name });
    return key;
  };
  for (const p of data.payments) if (p.month.startsWith(year)) add(p.brand_id, p.client_name);
  for (const i of data.invoices) if (!i.refund && i.month.startsWith(year)) add(i.brand_id, i.client_name);
  for (const rows of byMonth.values()) {
    for (const r of rows) if (r.state === 'pendiente') add(r.plan.brand_id, r.plan.brand_id);
  }

  const mine = (key: string, brandId: string | null, name: string) => (brandId ?? `x:${name}`) === key;
  const rows = [...clients].map(([key, client]) => {
    const cells = months.map((month) => {
      const charges = byMonth.get(month)!.filter((r) => r.plan.brand_id === client.brandId);
      const sum = (list: { amount_ars: number }[]) => list.reduce((a, x) => a + x.amount_ars, 0);
      return {
        month,
        collected: sum(data.payments.filter((p) => monthOf(p.month) === month && mine(key, p.brand_id, p.client_name))),
        invoiced: sum(data.invoices.filter((i) => !i.refund && monthOf(i.month) === month && mine(key, i.brand_id, i.client_name))),
        pending: charges.some((r) => r.state === 'pendiente'),
        missingInvoice: charges.some((r) => r.missingInvoice),
      };
    });
    return { key, ...client, cells, total: cells.reduce((a, c) => a + c.collected, 0), share: 0 };
  });
  const income = rows.reduce((a, r) => a + r.total, 0);
  return rows.map((r) => ({ ...r, share: income > 0 ? r.total / income : 0 })).sort((a, b) => b.total - a.total);
}

/** What a plan still doesn't say, so the page can ask instead of guess. */
export type PlanGap = 'end' | 'scope' | 'invoiced';

export function planGaps(plan: Plan): PlanGap[] {
  const gaps: PlanGap[] = [];
  if (plan.kind === 'mensual' && plan.ends_on === null) gaps.push('end');
  if (!plan.scope) gaps.push('scope');
  if (plan.invoiced === null) gaps.push('invoiced');
  return gaps;
}

export type PlanStage = 'propuesto' | 'vigente' | 'futuro' | 'terminado';

export function planStage(plan: Plan, currentMonth: string): PlanStage {
  const last = plan.kind === 'proyecto' ? monthOf(plan.starts_on) : plan.ends_on && monthOf(plan.ends_on);
  if (last && last < currentMonth) return 'terminado';
  if (plan.status === 'propuesto') return 'propuesto';
  return monthOf(plan.starts_on) > currentMonth ? 'futuro' : 'vigente';
}

/** Another plan of the brand already takes over when this one ends. */
export function hasSuccessor(plan: Plan, plans: Plan[]): boolean {
  return plans.some(
    (p) =>
      p.id !== plan.id && p.brand_id === plan.brand_id && p.kind === 'mensual' && p.status === 'acordado' &&
      plan.ends_on !== null && p.starts_on > plan.starts_on && (p.ends_on === null || p.ends_on > plan.ends_on),
  );
}

/**
 * A new price from a month on: the running plan closes the month before
 * and a copy starts, so what was already charged keeps its amount.
 */
export function planWithNewPrice(plan: Plan, month: string, amount: number): { closed: Pick<Plan, 'ends_on'>; next: Omit<Plan, 'id'> } {
  const { id: _id, ...rest } = plan;
  return {
    closed: { ends_on: firstDay(shiftMonth(month, -1)) },
    next: { ...rest, amount, starts_on: firstDay(month), next_adjust_on: null },
  };
}

export interface TaxStatus {
  category: string;
  cap: number;
  used: number;
  left: number;
  /** 0 to 1 and beyond. */
  ratio: number;
  asOf: string;
  /** Invoices issued after ARCA's figure and added to it. */
  added: number;
}

/** null until someone loads ARCA's figures. */
export function taxStatus(settings: FinanceSettings, invoices: Invoice[]): TaxStatus | null {
  const { tax_category: category, tax_cap: cap, tax_invoiced: base, tax_as_of: asOf } = settings;
  if (!category || cap === null || base === null || !asOf) return null;
  const later = invoices.filter((i) => i.issued_on > asOf);
  const used = base + later.reduce((a, i) => a + i.amount_ars, 0);
  return { category, cap, used, left: cap - used, ratio: used / cap, asOf, added: later.length };
}
