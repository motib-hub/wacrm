import { describe, expect, it } from 'vitest';
import { missingInvoices } from '../finance/rules';
import type { FinanceData, Payment, Plan } from '../finance/types';
import type { FunnelItem } from '../funnel/types';
import { endChoices, NO_INVOICE, openQuestions, withWaivedInvoices } from './rules';
import type { Answer } from './types';

const NOW = new Date('2026-06-20T12:00:00Z');
const TODAY = '2026-06-20';
const plan = (over: Partial<Plan> = {}): Plan => ({
  id: 'p', brand_id: 'acme', name: 'Plan', kind: 'mensual', status: 'acordado', amount: 1000, currency: 'ARS',
  starts_on: '2026-06-01', ends_on: '2026-12-01', payer: null, invoiced: false, scope: null, note: null, adjust_note: null, next_adjust_on: null, ...over,
});
const paid = (month: string, plan_id = 'p'): Payment => ({
  id: `${plan_id}${month}`, plan_id, brand_id: 'acme', client_name: 'Acme', month: `${month}-01`, amount_ars: 1000, paid_on: null, note: null,
});
const finance = (over: Partial<FinanceData> = {}): FinanceData => ({
  plans: [], payments: [], invoices: [], expenses: [], fx: [],
  settings: { payment_details: null, tax_category: null, tax_cap: null, tax_invoiced: null, tax_as_of: null }, ...over,
});
const item = (over: Partial<FunnelItem> = {}): FunnelItem => ({
  id: 'i', brand_id: 'acme', title: 'Mandar fotos', detail: null, owner: 'cliente', status: 'abierto', due_date: null, priority: 2,
  source: 'historial', scope: null, ref: null, created_at: '2026-06-01T12:00:00Z', moved_at: '2026-06-01T12:00:00Z', closed_at: null, ...over,
});
const answer = (key: string, ask_again_on: string | null = null, said = 'x'): Answer => ({ key, answer: said, ask_again_on });
const ids = (over: Partial<FinanceData>, answers: Answer[] = [], today = TODAY, items: FunnelItem[] = []) =>
  openQuestions({ finance: finance(over), answers, items }, today, NOW).map((q) => q.id);

describe('openQuestions', () => {
  it('asks nothing when everything adds up', () => {
    expect(ids({ plans: [plan()], payments: [paid('2026-06')] })).toEqual([]);
  });

  it('asks who paid once the days to pay are ending, and for older months right away', () => {
    expect(ids({ plans: [plan()] }, [], '2026-06-07')).toEqual([]);
    expect(ids({ plans: [plan()] }, [], '2026-06-08')).toEqual(['cobro:p:2026-06']);
    expect(ids({ plans: [plan()] }, [], '2026-07-01')).toEqual(['cobro:p:2026-06']);
  });

  it('stays quiet until the day it was told to ask again', () => {
    const later = [answer('cobro:p:2026-06', '2026-06-21')];
    expect(ids({ plans: [plan()] }, later)).toEqual([]);
    expect(ids({ plans: [plan()] }, later, '2026-06-21')).toEqual(['cobro:p:2026-06']);
    expect(ids({ plans: [plan()] }, [answer('cobro:p:2026-06')], '2026-12-31')).not.toContain('cobro:p:2026-06');
  });

  it('asks about a proposal only when it is about to start or already did', () => {
    const proposal = (starts_on: string, ends_on: string | null = null) => ({ plans: [plan({ status: 'propuesto', starts_on, ends_on })] });
    expect(ids(proposal('2026-07-01'))).toEqual(['propuesta:p']);
    expect(ids(proposal('2026-08-01'))).toEqual([]);
    expect(ids(proposal('2026-03-01', '2026-05-01'))).toEqual([]);
  });

  it('groups the missing invoices of a client and drops the months already settled', () => {
    const d = { plans: [plan({ invoiced: true, starts_on: '2026-04-01' })], payments: [paid('2026-04'), paid('2026-05'), paid('2026-06')] };
    const q = openQuestions({ finance: finance(d), items: [], answers: [answer('factura:acme:2026-05', null, NO_INVOICE)] }, TODAY, NOW);
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ id: 'factura:acme', keys: ['factura:acme:2026-04', 'factura:acme:2026-06'] });
  });

  it('asks once per client whether it is invoiced, only for what is running', () => {
    const plans = [plan({ invoiced: null }), plan({ id: 'q', invoiced: null, starts_on: '2026-09-01' }), plan({ id: 'old', invoiced: null, starts_on: '2026-01-01', ends_on: '2026-02-01' })];
    const q = openQuestions({ finance: finance({ plans, payments: [paid('2026-06'), paid('2026-01', 'old'), paid('2026-02', 'old')] }), items: [], answers: [] }, TODAY, NOW);
    expect(q).toHaveLength(1);
    expect(q[0].kind === 'facturado' && q[0].plans.map((p) => p.id)).toEqual(['p', 'q']);
  });

  it('asks for the end of a monthly plan and to confirm an expense', () => {
    const expense = { id: 'e', label: 'Gasto', amount: 1, currency: 'ARS' as const, starts_on: '2026-01-01', ends_on: null, confirmed: false, note: null };
    const d = { plans: [plan({ ends_on: null })], payments: [paid('2026-06')], expenses: [expense, { ...expense, id: 'f', ends_on: '2026-05-01' }] };
    expect(ids(d)).toEqual(['fin:p', 'gasto:e']);
  });

  it('asks about the longest wait of each client, and moves on when it is put off', () => {
    const items = [item({ id: 'a', moved_at: '2026-06-02T12:00:00Z' }), item({ id: 'b' }), item({ id: 'c', brand_id: 'beta', moved_at: '2026-06-15T12:00:00Z' }), item({ id: 'd', owner: 'admin' })];
    expect(ids({}, [], TODAY, items)).toEqual(['cliente:b']);
    expect(ids({}, [answer('cliente:b', '2026-06-27')], TODAY, items)).toEqual(['cliente:a']);
  });
});

describe('answers', () => {
  it('stop every screen from flagging a month without an invoice', () => {
    const d = finance({ plans: [plan({ invoiced: true, starts_on: '2026-05-01' })] });
    expect(missingInvoices(d, '2026-06').map((r) => r.month)).toEqual(['2026-05', '2026-06']);
    const waived = withWaivedInvoices(d, [answer('factura:acme:2026-05', null, NO_INVOICE), answer('factura:acme:2026-06', '2026-07-01', 'hacer')]);
    expect(missingInvoices(waived, '2026-06').map((r) => r.month)).toEqual(['2026-06']);
  });
  it('offers ends counted from today, or from the start of a plan to come', () => {
    expect(endChoices('2026-01-01', TODAY)).toEqual(['2026-08-01', '2026-11-01', '2027-05-01']);
    expect(endChoices('2026-08-01', TODAY)).toEqual(['2026-10-01', '2027-01-01', '2027-07-01']);
  });
});
