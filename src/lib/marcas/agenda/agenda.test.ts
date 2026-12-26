import { describe, expect, it } from 'vitest';
import type { FinanceData, Plan } from '../finance/types';
import type { FunnelItem, SignalStatus } from '../funnel/types';
import { agendaEntries, agendaNotices, completeDate, type AgendaSources } from './rules';
import { agendaLine } from './spanish';
import type { AgendaDate } from './types';

const TODAY = '2026-06-15';
const date = (over: Partial<AgendaDate> = {}): AgendaDate => ({
  id: 'd', brand_id: null, title: 'Vence el dominio', detail: null, kind: 'tecnico', due_on: '2026-06-25', notice_days: 15, repeats: 'no', done_at: null, ...over,
});
const plan = (over: Partial<Plan> = {}): Plan => ({
  id: 'p', brand_id: 'acme', name: 'Plan mensual', kind: 'mensual', status: 'acordado', amount: 1, currency: 'ARS',
  starts_on: '2026-06-01', ends_on: null, payer: null, invoiced: true, scope: null, note: null, adjust_note: null, next_adjust_on: null, ...over,
});
const finance = (plans: Plan[], paid: string[] = []): FinanceData => ({
  plans, invoices: [], expenses: [], fx: [],
  payments: paid.map((id) => ({ id, plan_id: id, brand_id: 'acme', client_name: 'Acme', month: '2026-06-01', amount_ars: 1, paid_on: null, note: null })),
  settings: { payment_details: null, tax_category: null, tax_cap: null, tax_invoiced: null, tax_as_of: null },
});
const entries = (over: Partial<AgendaSources>) => agendaEntries({ dates: [], items: [], signals: [], finance: null, ...over }, TODAY);

describe('agendaEntries', () => {
  it('opens a typed date when its notice starts and forgets it once done', () => {
    expect(entries({ dates: [date()] })[0]).toMatchObject({ open: true, late: false });
    expect(entries({ dates: [date({ notice_days: 3 })] })[0].open).toBe(false);
    expect(entries({ dates: [date({ due_on: '2026-06-14' })] })[0].late).toBe(true);
    expect(entries({ dates: [date({ done_at: '2026-06-01T00:00:00Z' })] })).toEqual([]);
  });

  it('asks for the renewal before the last month, unless one is agreed', () => {
    const ending = plan({ ends_on: '2026-07-01' });
    expect(entries({ finance: finance([ending], ['p']) })).toMatchObject([{ origin: 'renovacion', date: '2026-07-01', open: true }]);
    const next = plan({ id: 'q', starts_on: '2026-08-01' });
    expect(entries({ finance: finance([ending, next], ['p']) })).toEqual([]);
  });

  it('groups what is left to collect by month and drops it once collected', () => {
    const two = [plan(), plan({ id: 'q', brand_id: 'beta' })];
    expect(entries({ finance: finance(two) })).toMatchObject([{ origin: 'cobros', month: '2026-06', count: 2, brandId: null, late: true }]);
    expect(entries({ finance: finance(two, ['p']) })).toMatchObject([{ count: 1, brandId: 'beta' }]);
    expect(entries({ finance: finance(two, ['p', 'q']) })).toEqual([]);
    expect(entries({ finance: finance([plan({ status: 'propuesto', ends_on: '2026-06-01' })]) })).toEqual([]);
  });

  it('includes pending items and queues, but not among the notices', () => {
    const item = { id: 'i', title: 'Llamar', brand_id: null, status: 'agendado', due_date: '2026-06-16' } as FunnelItem;
    const queue = { id: 'c', label: 'Cola', kind: 'cola', every_days: 7, covers_until: '2026-06-20', brand_id: 'acme', note: null } as SignalStatus;
    const all = entries({ items: [item], signals: [queue], dates: [date()] });
    expect(all.map((e) => e.origin)).toEqual(['pendiente', 'cola', 'fecha']);
    expect(agendaNotices(all).map((e) => e.origin)).toEqual(['fecha']);
  });
});

describe('completeDate', () => {
  const at = '2026-06-15T12:00:00Z';
  it('closes a one-off and moves a repeating one past today', () => {
    expect(completeDate(date(), TODAY, at)).toEqual({ due_on: '2026-06-25', done_at: at });
    expect(completeDate(date({ repeats: 'mensual', due_on: '2026-06-20' }), TODAY, at)).toEqual({ due_on: '2026-07-20', done_at: null });
    expect(completeDate(date({ repeats: 'mensual', due_on: '2026-03-31' }), TODAY, at).due_on).toBe('2026-06-30');
    expect(completeDate(date({ repeats: 'anual', due_on: '2026-06-01' }), TODAY, at).due_on).toBe('2027-06-01');
  });
});

describe('agendaLine', () => {
  it('names who it is about and never an amount', () => {
    const [late] = entries({ finance: finance([plan()]) });
    expect(agendaLine(late, 'Acme')).toBe('Acme: falta cobrar junio');
    const [two] = entries({ finance: finance([plan(), plan({ id: 'q', brand_id: 'beta' })]) });
    expect(agendaLine(two, null)).toBe('Falta cobrar junio a 2 clientes');
    expect(agendaLine(entries({ dates: [date({ due_on: '2026-06-14' })] })[0], null)).toBe('Vence el dominio (venció el 14/6)');
  });
});
