import { describe, expect, it } from 'vitest';
import { chargeMessage } from './message';
import {
  chargeRows, compareRows, hasSuccessor, missingInvoices, monthTotals, planGaps, planStage, planWithNewPrice, rateFor, taxStatus, unpaidRows, yearGrid,
} from './rules';
import type { Expense, FinanceData, Invoice, Payment, Plan } from './types';

const NOW = '2026-06';
let n = 0;
const plan = (over: Partial<Plan> = {}): Plan => ({
  id: `p${++n}`, brand_id: 'acme', name: 'Plan', kind: 'mensual', status: 'acordado', amount: 1000, currency: 'ARS',
  starts_on: '2026-05-01', ends_on: null, payer: null, invoiced: true, scope: null, note: null, adjust_note: null, next_adjust_on: null, ...over,
});
const payment = (over: Partial<Payment> = {}): Payment => ({
  id: `y${++n}`, plan_id: null, brand_id: 'acme', client_name: 'Acme', month: '2026-06-01', amount_ars: 1000, paid_on: null, note: null, ...over,
});
const invoice = (over: Partial<Invoice> = {}): Invoice => ({
  id: `i${++n}`, brand_id: 'acme', client_name: 'Acme', number: n, month: '2026-06-01', issued_on: '2026-06-03', amount_ars: 1000, refund: false, note: null, ...over,
});
const expense = (over: Partial<Expense> = {}): Expense => ({
  id: `e${++n}`, label: 'Gasto', amount: 100, currency: 'ARS', starts_on: '2026-01-01', ends_on: null, confirmed: true, note: null, ...over,
});
const data = (over: Partial<FinanceData> = {}): FinanceData => ({
  plans: [], payments: [], invoices: [], expenses: [], fx: [],
  settings: { payment_details: null, tax_category: null, tax_cap: null, tax_invoiced: null, tax_as_of: null }, ...over,
});

describe('rateFor', () => {
  const fx = [{ month: '2026-03-01', ars_per_usd: 1400 }, { month: '2026-05-01', ars_per_usd: 1500 }];
  it('uses the month or the last one known before it, never a later one', () => {
    expect([rateFor(fx, '2026-05'), rateFor(fx, '2026-04'), rateFor(fx, '2026-09'), rateFor(fx, '2026-02')]).toEqual([1500, 1400, 1500, null]);
  });
});

describe('chargeRows', () => {
  it('tells collected, pending, future and proposed apart', () => {
    const paid = plan();
    const d = data({ plans: [paid, plan(), plan({ status: 'propuesto' })], payments: [payment({ plan_id: paid.id })] });
    expect(chargeRows(d, '2026-06', NOW).map((r) => r.state)).toEqual(['cobrado', 'pendiente', 'propuesto']);
    expect(chargeRows(d, '2026-07', NOW).map((r) => r.state)).toEqual(['futuro', 'futuro', 'propuesto']);
    expect(chargeRows(d, '2026-04', NOW)).toEqual([]);
  });
  it('knows when the pesos come from an earlier dollar', () => {
    const d = data({ plans: [plan({ amount: 10, currency: 'USD' })], fx: [{ month: '2026-05-01', ars_per_usd: 1500 }] });
    expect(chargeRows(d, '2026-05', NOW)[0]).toMatchObject({ expected: 15000, estimated: false });
    expect(chargeRows(d, '2026-06', NOW)[0]).toMatchObject({ expected: 15000, estimated: true });
  });
  it('puts what needs action first and proposals last', () => {
    const paid = plan({ brand_id: 'paid' });
    const d = data({
      plans: [plan({ brand_id: 'idea', status: 'propuesto' }), paid, plan({ brand_id: 'small', amount: 1 }), plan({ brand_id: 'big' })],
      payments: [payment({ plan_id: paid.id })],
    });
    expect(chargeRows(d, '2026-06', NOW).sort(compareRows).map((r) => r.plan.brand_id)).toEqual(['big', 'small', 'paid', 'idea']);
  });
  it('charges a project once and respects the last month of a plan', () => {
    const d = data({ plans: [plan({ kind: 'proyecto' }), plan({ ends_on: '2026-05-01' })] });
    expect(chargeRows(d, '2026-05', NOW)).toHaveLength(2);
    expect(chargeRows(d, '2026-06', NOW)).toEqual([]);
  });
  it('flags a missing invoice only when the plan is invoiced and the month started', () => {
    const d = data({ plans: [plan(), plan({ brand_id: 'b', invoiced: null }), plan({ brand_id: 'c' })], invoices: [invoice({ brand_id: 'c' })] });
    expect(chargeRows(d, '2026-06', NOW).map((r) => r.missingInvoice)).toEqual([true, false, false]);
    expect(chargeRows(d, '2026-07', NOW).some((r) => r.missingInvoice)).toBe(false);
    expect(missingInvoices(d, NOW).map((r) => `${r.plan.brand_id} ${r.month}`)).toEqual(['acme 2026-05', 'c 2026-05', 'acme 2026-06']);
  });
});

describe('monthTotals', () => {
  it('counts what was paid over what was agreed, and never a proposal', () => {
    const paid = plan({ amount: 100, currency: 'USD' });
    const d = data({
      plans: [paid, plan({ amount: 500 }), plan({ status: 'propuesto', amount: 9999 })],
      payments: [payment({ plan_id: paid.id, amount_ars: 160000 }), payment({ client_name: 'Viejo', brand_id: null, amount_ars: 40 })],
      invoices: [invoice({ amount_ars: 70 }), invoice({ amount_ars: 30, refund: true })],
      expenses: [expense(), expense({ amount: 2, currency: 'USD' }), expense({ ends_on: '2026-05-01' })],
      fx: [{ month: '2026-06-01', ars_per_usd: 1500 }],
    });
    expect(monthTotals(d, '2026-06', NOW)).toEqual({
      agreed: 160540, collected: 160040, invoiced: 70, expenses: 3100, left: 157440, approximate: false,
    });
  });
  it('does not claim what is left without a single expense loaded', () => {
    expect(monthTotals(data({ plans: [plan()] }), '2026-06', NOW)).toMatchObject({ agreed: 1000, left: null });
  });
  it('says so when a dollar is missing or an expense is not confirmed', () => {
    expect(monthTotals(data({ plans: [plan({ currency: 'USD' })] }), '2026-06', NOW).approximate).toBe(true);
    expect(monthTotals(data({ expenses: [expense({ confirmed: false })] }), '2026-06', NOW).approximate).toBe(true);
  });
});

describe('unpaidRows', () => {
  it('lists every month nobody marked, up to the current one', () => {
    const p = plan({ starts_on: '2026-04-01' });
    const d = data({ plans: [p], payments: [payment({ plan_id: p.id, month: '2026-05-01' })] });
    expect(unpaidRows(d, NOW).map((r) => r.month)).toEqual(['2026-04', '2026-06']);
  });
});

describe('yearGrid', () => {
  it('sums each client and its share, former clients included', () => {
    const d = data({
      payments: [payment({ amount_ars: 300 }), payment({ brand_id: null, client_name: 'Viejo', month: '2026-01-01', amount_ars: 100 }), payment({ month: '2025-12-01' })],
      invoices: [invoice({ amount_ars: 300 })],
    });
    const rows = yearGrid(d, '2026', new Map([['acme', 'Acme SA']]), NOW);
    expect(rows.map((r) => [r.name, r.total, r.share])).toEqual([['Acme SA', 300, 0.75], ['Viejo', 100, 0.25]]);
    expect(rows[0].cells[5]).toMatchObject({ month: '2026-06', collected: 300, invoiced: 300, pending: false });
  });
  it('shows a client that has not paid anything yet', () => {
    const rows = yearGrid(data({ plans: [plan({ starts_on: '2026-06-01' })] }), '2026', new Map(), NOW);
    expect(rows[0].cells.filter((c) => c.pending).map((c) => c.month)).toEqual(['2026-06']);
  });
});

describe('plans', () => {
  it('knows its stage and what it still does not say', () => {
    expect(planStage(plan({ ends_on: '2026-05-01' }), NOW)).toBe('terminado');
    expect(planStage(plan(), NOW)).toBe('vigente');
    expect(planStage(plan({ starts_on: '2026-08-01' }), NOW)).toBe('futuro');
    expect(planStage(plan({ status: 'propuesto' }), NOW)).toBe('propuesto');
    expect(planGaps(plan({ invoiced: null }))).toEqual(['end', 'scope', 'invoiced']);
    expect(planGaps(plan({ ends_on: '2026-12-01', scope: 'Todo' }))).toEqual([]);
  });
  it('keeps the old price for the months already charged', () => {
    const { closed, next } = planWithNewPrice(plan({ next_adjust_on: '2026-07-01' }), '2026-07', 2000);
    expect(closed).toEqual({ ends_on: '2026-06-01' });
    expect(next).toMatchObject({ starts_on: '2026-07-01', amount: 2000, next_adjust_on: null });
    expect(next).not.toHaveProperty('id');
  });
  it('sees the agreed plan that follows, not a proposed one', () => {
    const now = plan({ ends_on: '2026-06-01' });
    const after = plan({ starts_on: '2026-07-01' });
    expect(hasSuccessor(now, [now, after])).toBe(true);
    expect(hasSuccessor(now, [now, { ...after, status: 'propuesto' }])).toBe(false);
  });
});

describe('taxStatus', () => {
  it("adds to ARCA's figure only what was issued after it", () => {
    const settings = { payment_details: null, tax_category: 'X', tax_cap: 1000, tax_invoiced: 700, tax_as_of: '2026-06-10' };
    const s = taxStatus(settings, [invoice({ amount_ars: 50 }), invoice({ amount_ars: 200, issued_on: '2026-06-11' })]);
    expect(s).toMatchObject({ used: 900, left: 100, ratio: 0.9, added: 1 });
    expect(taxStatus({ ...settings, tax_cap: null }, [])).toBeNull();
  });
});

describe('chargeMessage', () => {
  it('shows the dollar of the day only for plans in dollars', () => {
    expect(chargeMessage({ plan: { amount: 500, currency: 'USD' }, month: '2026-12', rate: 1500, today: '2026-12-01', paymentDetails: 'Alias: x' })).toBe(
      'https://dolarhoy.com/\n\n01/12/26 Cotización dólarB: $1.500\nMonto en dólares: 500 USD\n\n*Diciembre = $750.000*\n\nAlias: x',
    );
    expect(chargeMessage({ plan: { amount: 320000, currency: 'ARS' }, month: '2027-01', rate: null, today: '2027-01-02', paymentDetails: null })).toBe('*Enero = $320.000*');
    expect(chargeMessage({ plan: { amount: 1, currency: 'USD' }, month: '2027-01', rate: null, today: '2027-01-02', paymentDetails: null })).toBeNull();
  });
});
