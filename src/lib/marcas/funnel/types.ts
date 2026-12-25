/**
 * The funnel (fork-only, 074_motib_funnel): everything pending in one
 * list, plus the signals that say whether what should keep happening
 * still does. Shapes mirror the tables.
 */

/** Who has to move it. Labels live under `Marcas.funnel.owner`. */
export const ITEM_OWNERS = ['admin', 'claude', 'equipo', 'cliente'] as const;
export type ItemOwner = (typeof ITEM_OWNERS)[number];

export const ITEM_STATUSES = ['abierto', 'agendado', 'hecho', 'descartado'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export type ItemSource = 'historial' | 'captura' | 'barrido' | 'whatsapp' | 'sistema';

export interface FunnelItem {
  id: string;
  brand_id: string | null;
  title: string;
  detail: string | null;
  owner: ItemOwner;
  status: ItemStatus;
  due_date: string | null;
  /** 1 = first, 2 = normal, 3 = whenever. */
  priority: number;
  source: ItemSource;
  scope: string | null;
  ref: string | null;
  created_at: string;
  moved_at: string;
  closed_at: string | null;
}

export type NewFunnelItem = Pick<FunnelItem, 'title'> &
  Partial<Pick<FunnelItem, 'brand_id' | 'owner' | 'due_date' | 'priority' | 'detail'>>;

export type FunnelItemPatch = Partial<
  Pick<FunnelItem, 'title' | 'brand_id' | 'owner' | 'status' | 'due_date' | 'priority'>
>;

export interface SignalStatus {
  id: string;
  label: string;
  kind: 'ritmo' | 'robot' | 'cola';
  brand_id: string | null;
  every_days: number;
  last_at: string | null;
  covers_until: string | null;
  auto: string | null;
  note: string | null;
  alert: string | null;
}

export const ITEM_COLUMNS =
  'id, brand_id, title, detail, owner, status, due_date, priority, source, scope, ref, created_at, moved_at, closed_at';
