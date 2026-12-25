import { argentinaDate, shiftDate } from '../instagram/tally';
import type { MarcasTask } from '../types';
import type { FunnelItem, ItemOwner, SignalStatus } from './types';

/**
 * The funnel's judgement calls (pure; rules.test.ts). The page and the
 * morning mail both read them, so they can never tell different stories.
 */

const DAY_MS = 86_400_000;
/** What one person can really move in a day. */
export const FOCUS_MAX = 3;
/** Untouched this long: do it, schedule it or drop it. */
export const QUIET_DAYS = 30;

export function isOpen(item: FunnelItem): boolean {
  return item.status === 'abierto' || item.status === 'agendado';
}

/** Open and on the table: a scheduled item stays out of sight until its day. */
export function isActive(item: FunnelItem, today: string): boolean {
  if (item.status === 'abierto') return true;
  return item.status === 'agendado' && item.due_date !== null && item.due_date <= today;
}

/** Overdue or due first, then priority, then nearest date, then oldest. */
export function compareItems(today: string) {
  return (a: FunnelItem, b: FunnelItem): number => {
    const dueNow = (i: FunnelItem) => (i.due_date !== null && i.due_date <= today ? 0 : 1);
    return (
      dueNow(a) - dueNow(b) ||
      a.priority - b.priority ||
      (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') ||
      a.created_at.localeCompare(b.created_at)
    );
  };
}

/** The few things to do today for one owner. */
export function focusItems(items: FunnelItem[], today: string, owner: ItemOwner = 'admin'): FunnelItem[] {
  return items
    .filter((i) => i.owner === owner && isActive(i, today))
    .sort(compareItems(today))
    .slice(0, FOCUS_MAX);
}

export function quietItems(items: FunnelItem[], now: Date): FunnelItem[] {
  return items
    .filter((i) => i.status === 'abierto' && !i.due_date && now.getTime() - Date.parse(i.moved_at) > QUIET_DAYS * DAY_MS)
    .sort((a, b) => a.moved_at.localeCompare(b.moved_at));
}

export interface DueEntry {
  key: string;
  title: string;
  brandId: string | null;
  date: string;
  late: boolean;
}

/** Everything with a date up to `days` ahead: funnel items and board tasks. */
export function dueEntries(items: FunnelItem[], tasks: MarcasTask[], today: string, days = 3): DueEntry[] {
  const limit = shiftDate(today, days);
  const entry = (key: string, title: string, brandId: string | null, date: string): DueEntry => ({
    key, title, brandId, date, late: date < today,
  });
  return [
    ...items.filter((i) => isOpen(i) && i.due_date && i.due_date <= limit).map((i) => entry(i.id, i.title, i.brand_id, i.due_date!)),
    ...tasks
      .filter((t) => t.status !== 'hecho' && t.due_date && t.due_date <= limit)
      .map((t) => entry(t.id, t.title, t.brand_id, t.due_date!)),
  ].sort((a, b) => a.date.localeCompare(b.date));
}

export interface SignalVerdict {
  late: boolean;
  /** ritmo/robot: whole days since the last sign (null = never). cola: days still covered. */
  days: number | null;
}

export function judgeSignal(signal: SignalStatus, now: Date): SignalVerdict {
  if (signal.kind === 'cola') {
    if (!signal.covers_until) return { late: true, days: null };
    const today = argentinaDate(now);
    const days = Math.round((Date.parse(signal.covers_until) - Date.parse(today)) / DAY_MS);
    return { late: days < Number(signal.every_days), days };
  }
  if (!signal.last_at) return { late: true, days: null };
  const elapsed = (now.getTime() - Date.parse(signal.last_at)) / DAY_MS;
  return { late: elapsed > Number(signal.every_days), days: Math.max(0, Math.floor(elapsed)) };
}

/** Signals that need attention: reported trouble first, then robots, then the rest. */
export function brokenSignals(signals: SignalStatus[], now: Date): (SignalStatus & SignalVerdict)[] {
  const rank = (s: SignalStatus) => (s.alert ? 0 : s.kind === 'robot' ? 1 : 2);
  return signals
    .map((s) => ({ ...s, ...judgeSignal(s, now) }))
    .filter((s) => s.late || s.alert)
    .sort((a, b) => rank(a) - rank(b));
}
