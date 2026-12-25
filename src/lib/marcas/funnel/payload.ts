import { ITEM_OWNERS, ITEM_STATUSES, type ItemOwner, type ItemSource, type ItemStatus } from './types';
import type { IncomingItem } from './sync';

/**
 * Body of POST /api/marcas/hub/ingest (pure; payload.test.ts). Every part
 * is optional; anything malformed rejects the whole request, naming the
 * field, so a script's bug never half-writes.
 */

export interface IngestPayload {
  /** Full lists: what is missing from them gets closed. */
  sync: { scope: string; brand: string | null; items: IncomingItem[] }[];
  /** Loose items: weekly sweep proposals, requests found in chats. */
  items: {
    title: string;
    detail: string | null;
    brand: string | null;
    owner: ItemOwner;
    due: string | null;
    priority: number;
    source: Exclude<ItemSource, 'historial'>;
  }[];
  /** Decisions taken in a chat, by item id. */
  ops: { id: string; title?: string; owner?: ItemOwner; status?: ItemStatus; due?: string | null; priority?: number }[];
  /** `alive: false` reports trouble without counting as a sign of life. */
  signals: { id: string; alive: boolean; covers_until?: string; note?: string | null; alert: string | null }[];
}

export class PayloadError extends Error {}

type Obj = Record<string, unknown>;
type Read<T> = (value: unknown, path: string) => T;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SCOPE = /^[a-z]+:[a-z0-9-]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const LOOSE_SOURCES = ['captura', 'barrido', 'whatsapp', 'sistema'] as const;

function fail(path: string): never {
  throw new PayloadError(path);
}

const text =
  (max: number, pattern?: RegExp): Read<string> =>
  (v, path) => {
    const s = typeof v === 'string' ? v.trim() : '';
    return s && s.length <= max && (!pattern || pattern.test(s)) ? s : fail(path);
  };

const oneOf =
  <T extends string>(options: readonly T[]): Read<T> =>
  (v, path) =>
    options.includes(v as T) ? (v as T) : fail(path);

const orNull =
  <T>(read: Read<T>): Read<T | null> =>
  (v, path) =>
    v === null || v === undefined || v === '' ? null : read(v, path);

const priority: Read<number> = (v, path) => (v === 1 || v === 2 || v === 3 ? v : fail(path));

function list<T>(value: unknown, path: string, max: number, read: (o: Obj, path: string) => T): T[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > max) return fail(path);
  return value.map((entry, i) => {
    const at = `${path}.${i}`;
    return entry && typeof entry === 'object' && !Array.isArray(entry) ? read(entry as Obj, at) : fail(at);
  });
}

const title = text(300);
const detail = orNull(text(4000));
const brand = orNull(text(60, SLUG));
const date = text(10, DATE);
const owner = oneOf(ITEM_OWNERS);
const given = <T>(o: Obj, key: string, path: string, read: Read<T>): Partial<Record<string, T>> =>
  o[key] === undefined ? {} : { [key]: read(o[key], `${path}.${key}`) };

export function parseIngest(body: unknown): IngestPayload {
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail('body');
  const b = body as Obj;
  return {
    sync: list(b.sync, 'sync', 40, (o, p) => ({
      scope: text(80, SCOPE)(o.scope, `${p}.scope`),
      brand: brand(o.brand, `${p}.brand`),
      // Required: a missing list must not read as "everything is done".
      items: o.items === undefined ? fail(`${p}.items`) : list(o.items, `${p}.items`, 300, (i, at) => ({
        ref: text(80)(i.ref, `${at}.ref`),
        title: title(i.title, `${at}.title`),
        detail: detail(i.detail, `${at}.detail`),
        owner: owner(i.owner ?? 'admin', `${at}.owner`),
      })),
    })),
    items: list(b.items, 'items', 100, (o, p) => ({
      title: title(o.title, `${p}.title`),
      detail: detail(o.detail, `${p}.detail`),
      brand: brand(o.brand, `${p}.brand`),
      owner: owner(o.owner ?? 'admin', `${p}.owner`),
      due: orNull(date)(o.due, `${p}.due`),
      priority: priority(o.priority ?? 2, `${p}.priority`),
      source: oneOf(LOOSE_SOURCES)(o.source ?? 'sistema', `${p}.source`),
    })),
    ops: list(b.ops, 'ops', 300, (o, p) => ({
      id: text(36, UUID)(o.id, `${p}.id`),
      ...given(o, 'title', p, title),
      ...given(o, 'owner', p, owner),
      ...given(o, 'status', p, oneOf(ITEM_STATUSES)),
      ...given(o, 'due', p, orNull(date)),
      ...given(o, 'priority', p, priority),
    })) as IngestPayload['ops'],
    signals: list(b.signals, 'signals', 60, (o, p) => ({
      id: text(60, SLUG)(o.id, `${p}.id`),
      alive: o.alive !== false,
      ...given(o, 'covers_until', p, date),
      ...given(o, 'note', p, orNull(text(500))),
      alert: orNull(text(500))(o.alert, `${p}.alert`),
    })) as IngestPayload['signals'],
  };
}
