import type { AgendaEntry } from '../agenda/types';
import { chargeRows, type ChargeRow } from '../finance/rules';
import type { FinanceData } from '../finance/types';
import type { FunnelItem, ItemOwner } from '../funnel/types';
import { monthOf, monthsBetween } from '../months';
import type { MarcasBrand } from '../types';
import { ACCESS_STATES, type BrandAccess, type BrandEntry } from './types';

/** What the clients page and a brand's file show (pure; file.test.ts). */

/** The first dated thing of each brand; `entries` come sorted by date. */
export function nextByBrand(entries: AgendaEntry[]): Map<string, AgendaEntry> {
  const out = new Map<string, AgendaEntry>();
  for (const e of entries) if (e.brandId && !out.has(e.brandId)) out.set(e.brandId, e);
  return out;
}

/** Whoever has something due first goes first; the rest keep their order. */
export function sortByNext(brands: MarcasBrand[], next: Map<string, AgendaEntry>): MarcasBrand[] {
  const key = (b: MarcasBrand) => next.get(b.id)?.date ?? '9999';
  return [...brands].sort((a, b) => key(a).localeCompare(key(b)));
}

export const itemsOf = (items: FunnelItem[], brandId: string, owner: ItemOwner): FunnelItem[] =>
  items.filter((i) => i.brand_id === brandId && i.owner === owner && i.status === 'abierto');

/** What needs doing first: missing, then unverified, then ready. */
export function accessesOf(entries: BrandEntry[]): BrandAccess[] {
  return entries
    .filter((e): e is BrandAccess => e.kind === 'acceso')
    .sort((a, b) => ACCESS_STATES.indexOf(a.state) - ACCESS_STATES.indexOf(b.state));
}

/** Every month charged so far, newest first. */
export function chargeHistory(finance: FinanceData, brandId: string, currentMonth: string): ChargeRow[] {
  const own = { ...finance, plans: finance.plans.filter((p) => p.brand_id === brandId) };
  const first = own.plans.map((p) => monthOf(p.starts_on)).sort()[0];
  if (!first || first > currentMonth) return [];
  return monthsBetween(first, currentMonth)
    .reverse()
    .flatMap((m) => chargeRows(own, m, currentMonth))
    .filter((r) => r.state !== 'propuesto');
}
