import { hasSuccessor, unpaidRows } from '../finance/rules';
import type { FinanceData } from '../finance/types';
import { isOpen } from '../funnel/rules';
import type { FunnelItem, SignalStatus } from '../funnel/types';
import { shiftDate } from '../instagram/tally';
import { monthOf, sameDayNextMonth } from '../months';
import type { AgendaDate, AgendaEntry } from './types';

/**
 * One calendar out of what each module already knows (pure;
 * agenda.test.ts). Nothing derived is stored, so an entry disappears the
 * moment its reason does: collect the month, renew the plan, load the
 * queue.
 */

/** Clients pay from the 1st to the 10th; from the 8th it is worth a nudge. */
export const COLLECT_BY_DAY = '10';
const COLLECT_NOTICE = 2;
/** A renewal is talked about before the last month, not after it. */
const RENEW_NOTICE = 30;
const ADJUST_NOTICE = 15;

export interface AgendaSources {
  dates: AgendaDate[];
  items: FunnelItem[];
  signals: SignalStatus[];
  /** Left out when the reader has no access to money. */
  finance: FinanceData | null;
}

type Draft = Omit<AgendaEntry, 'late' | 'open'> & { notice: number };

function financeEntries(finance: FinanceData, today: string): Draft[] {
  const out: Draft[] = [];
  for (const plan of finance.plans) {
    if (plan.status !== 'acordado') continue;
    if (plan.kind === 'mensual' && plan.ends_on && monthOf(plan.ends_on) >= monthOf(today) && !hasSuccessor(plan, finance.plans)) {
      out.push({
        key: `renovacion:${plan.id}`, origin: 'renovacion', kind: 'plata', title: plan.name, detail: null,
        brandId: plan.brand_id, date: plan.ends_on, notice: RENEW_NOTICE,
      });
    }
    if (plan.next_adjust_on) {
      out.push({
        key: `ajuste:${plan.id}`, origin: 'ajuste', kind: 'plata', title: plan.name, detail: plan.adjust_note,
        brandId: plan.brand_id, date: plan.next_adjust_on, notice: ADJUST_NOTICE,
      });
    }
  }
  const unpaid = new Map<string, Set<string>>();
  for (const row of unpaidRows(finance, monthOf(today))) {
    unpaid.set(row.month, (unpaid.get(row.month) ?? new Set()).add(row.plan.brand_id));
  }
  for (const [month, brands] of unpaid) {
    out.push({
      key: `cobros:${month}`, origin: 'cobros', kind: 'plata', title: '', detail: null,
      brandId: brands.size === 1 ? [...brands][0] : null, date: `${month}-${COLLECT_BY_DAY}`, notice: COLLECT_NOTICE,
      month, count: brands.size,
    });
  }
  return out;
}

export function agendaEntries({ dates, items, signals, finance }: AgendaSources, today: string): AgendaEntry[] {
  const drafts: Draft[] = [
    ...dates
      .filter((d) => !d.done_at)
      .map((d): Draft => ({
        key: `fecha:${d.id}`, origin: 'fecha', kind: d.kind, title: d.title, detail: d.detail,
        brandId: d.brand_id, date: d.due_on, notice: d.notice_days, row: d,
      })),
    ...items
      .filter((i) => isOpen(i) && i.due_date)
      .map((i): Draft => ({
        key: `pendiente:${i.id}`, origin: 'pendiente', kind: 'cliente', title: i.title, detail: null,
        brandId: i.brand_id, date: i.due_date!, notice: 0,
      })),
    ...signals
      .filter((s) => s.kind === 'cola' && s.covers_until)
      .map((s): Draft => ({
        key: `cola:${s.id}`, origin: 'cola', kind: 'contenido', title: s.label, detail: s.note,
        brandId: s.brand_id, date: s.covers_until!, notice: Math.ceil(Number(s.every_days)),
      })),
    ...(finance ? financeEntries(finance, today) : []),
  ];
  return drafts
    .map(({ notice, ...entry }) => ({ ...entry, late: entry.date < today, open: shiftDate(entry.date, -notice) <= today }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}

/**
 * What deserves attention now and shows up nowhere else: pending items
 * and queues already have their own place on the summary and in the mail.
 */
export function agendaNotices(entries: AgendaEntry[]): AgendaEntry[] {
  return entries.filter((e) => e.open && e.origin !== 'pendiente' && e.origin !== 'cola');
}

/** What "done" means: a one-off closes, a repeating one jumps past today. */
export function completeDate(date: AgendaDate, today: string, nowIso: string): Pick<AgendaDate, 'due_on' | 'done_at'> {
  if (date.repeats === 'no') return { due_on: date.due_on, done_at: nowIso };
  const step = date.repeats === 'mensual' ? 1 : 12;
  // Counted from the stored day, so skipping February doesn't cost the 31st.
  let n = step;
  while (sameDayNextMonth(date.due_on, n) <= today) n += step;
  return { due_on: sameDayNextMonth(date.due_on, n), done_at: null };
}
