import type { FunnelItem, ItemOwner } from './types';

/**
 * Merges a list kept elsewhere (a brand's notes) into the funnel (pure;
 * sync.test.ts). The notes own the text; the hub owns every decision
 * taken there — owner, date, priority, title and status are set once, on
 * creation, and never overwritten.
 */

export interface IncomingItem {
  ref: string;
  title: string;
  detail: string | null;
  owner: ItemOwner;
}

type Known = Pick<FunnelItem, 'id' | 'ref' | 'title' | 'detail' | 'status'>;

export interface SyncPlan {
  create: IncomingItem[];
  /** Same thing, new wording: keep the row, follow the text. */
  update: { id: string; ref: string; detail: string | null }[];
  /** Gone from the notes: done there. */
  close: string[];
  /** Done in the hub but still written in the notes. Dropped ones stay quiet: they were never work. */
  closedInHub: string[];
}

const MATCH = 0.5;

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3),
  );
}

/** Share of words in common, 0 to 1 (Dice). */
export function similarity(a: string, b: string): number {
  const x = words(a);
  const y = words(b);
  if (x.size === 0 || y.size === 0) return 0;
  let common = 0;
  for (const w of x) if (y.has(w)) common++;
  return (2 * common) / (x.size + y.size);
}

const isClosed = (k: Known) => k.status === 'hecho' || k.status === 'descartado';

export function planSync(known: Known[], incoming: IncomingItem[]): SyncPlan {
  const plan: SyncPlan = { create: [], update: [], close: [], closedInHub: [] };
  const unmatched = new Map(known.map((k) => [k.ref!, k]));
  const fresh: IncomingItem[] = [];
  const pair = (row: Known, item: IncomingItem) => {
    unmatched.delete(row.ref!);
    if (row.status === 'hecho') plan.closedInHub.push(item.title);
    if (row.ref !== item.ref || row.detail !== item.detail) {
      plan.update.push({ id: row.id, ref: item.ref, detail: item.detail });
    }
  };

  for (const item of new Map(incoming.map((i) => [i.ref, i])).values()) {
    const row = unmatched.get(item.ref);
    if (row) pair(row, item);
    else fresh.push(item);
  }
  for (const item of fresh) {
    const text = `${item.title} ${item.detail ?? ''}`;
    let best: Known | null = null;
    let score = MATCH;
    for (const row of unmatched.values()) {
      if (isClosed(row)) continue;
      const s = similarity(text, `${row.title} ${row.detail ?? ''}`);
      if (s >= score) {
        best = row;
        score = s;
      }
    }
    if (best) pair(best, item);
    else plan.create.push(item);
  }
  plan.close = [...unmatched.values()].filter((k) => !isClosed(k)).map((k) => k.id);
  return plan;
}
