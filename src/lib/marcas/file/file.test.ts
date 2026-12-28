import { describe, expect, it } from 'vitest';
import type { AgendaEntry } from '../agenda/types';
import type { FinanceData, Plan } from '../finance/types';
import type { FunnelItem } from '../funnel/types';
import type { MarcasBrand } from '../types';
import { accessesOf, chargeHistory, itemsOf, nextByBrand, sortByNext } from './rules';
import type { BrandEntry } from './types';

const entry = (brandId: string | null, date: string) => ({ brandId, date, key: `${brandId}${date}` }) as AgendaEntry;
const brand = (id: string) => ({ id }) as MarcasBrand;
const plan = (over: Partial<Plan>) =>
  ({ id: 'p', brand_id: 'acme', kind: 'mensual', status: 'acordado', amount: 10, currency: 'ARS', starts_on: '2026-04-01', ends_on: null, invoiced: true, ...over }) as Plan;
const finance = (plans: Plan[]) =>
  ({ plans, fx: [], expenses: [], invoices: [{ brand_id: 'acme', month: '2026-04-01', refund: false, number: 7 }], payments: [{ plan_id: 'p', brand_id: 'acme', month: '2026-04-01', amount_ars: 10 }] }) as unknown as FinanceData;

describe('clients page', () => {
  it('puts first who has something due first and keeps the order of the rest', () => {
    const next = nextByBrand([entry('c', '2026-01-02'), entry(null, '2026-01-02'), entry('b', '2026-01-03'), entry('c', '2026-01-09')]);
    expect(next.get('c')?.date).toBe('2026-01-02');
    expect(sortByNext(['a', 'b', 'c', 'd'].map(brand), next).map((b) => b.id)).toEqual(['c', 'b', 'a', 'd']);
  });

  it('counts only what is open, of that brand and that owner', () => {
    const item = (over: Partial<FunnelItem>) => ({ brand_id: 'a', owner: 'admin', status: 'abierto', ...over }) as FunnelItem;
    const items = [item({}), item({ brand_id: 'b' }), item({ owner: 'cliente' }), item({ status: 'agendado' })];
    expect(itemsOf(items, 'a', 'admin')).toHaveLength(1);
  });
});

describe('file', () => {
  it('lists what is missing before what is ready', () => {
    const access = (state: string) => ({ kind: 'acceso', state }) as BrandEntry;
    const entries = [access('listo'), { kind: 'documento', state: null } as BrandEntry, access('sin_verificar'), access('falta')];
    expect(accessesOf(entries).map((e) => e.state)).toEqual(['falta', 'sin_verificar', 'listo']);
  });

  it('shows every month charged, newest first, without other brands or proposals', () => {
    const rows = chargeHistory(finance([plan({}), plan({ id: 'q', brand_id: 'beta', starts_on: '2026-01-01' }), plan({ id: 'r', status: 'propuesto' })]), 'acme', '2026-05');
    expect(rows.map((r) => [r.month, r.state, r.missingInvoice])).toEqual([['2026-05', 'pendiente', true], ['2026-04', 'cobrado', false]]);
    expect(chargeHistory(finance([plan({ starts_on: '2026-08-01' })]), 'acme', '2026-05')).toEqual([]);
  });
});
