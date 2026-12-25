import { describe, expect, it } from 'vitest';
import type { MarcasTask } from '../types';
import { buildBrief } from './brief';
import { parseIngest } from './payload';
import { brokenSignals, dueEntries, focusItems, judgeSignal, quietItems } from './rules';
import { planSync, similarity } from './sync';
import type { FunnelItem, SignalStatus } from './types';

const NOW = new Date('2026-06-15T12:00:00Z'); // a Monday, 9:00 in Argentina
const TODAY = '2026-06-15';

let n = 0;
const item = (over: Partial<FunnelItem> = {}): FunnelItem => ({
  id: `i${++n}`, brand_id: null, title: `Item ${n}`, detail: null, owner: 'admin', status: 'abierto', due_date: null,
  priority: 2, source: 'captura', scope: null, ref: null, created_at: '2026-06-10T00:00:00Z',
  moved_at: '2026-06-10T00:00:00Z', closed_at: null, ...over,
});
const signal = (over: Partial<SignalStatus> = {}): SignalStatus => ({
  id: 's', label: 'Señal', kind: 'ritmo', brand_id: null, every_days: 4, last_at: '2026-06-14T12:00:00Z',
  covers_until: null, auto: null, note: null, alert: null, ...over,
});
const task = (over: Partial<MarcasTask>): MarcasTask => ({
  id: 't', brand_id: 'acme', title: 'Tarea', status: 'hacer', assignee_id: null, due_date: null,
  created_at: '', updated_at: '', done_at: null, ...over,
});

describe('focusItems', () => {
  it('takes three: overdue first, then priority', () => {
    const late = item({ due_date: '2026-06-14', priority: 3 });
    const top = item({ priority: 1 });
    const rest = [item(), item(), item({ owner: 'claude', priority: 1 })];
    expect(focusItems([...rest, top, late], TODAY).map((i) => i.id)).toEqual([late.id, top.id, rest[0].id]);
  });
  it('hides a scheduled item until its day', () => {
    expect(focusItems([item({ status: 'agendado', due_date: '2026-06-16' })], TODAY)).toEqual([]);
    expect(focusItems([item({ status: 'agendado', due_date: TODAY })], TODAY)).toHaveLength(1);
  });
});

describe('quietItems and dueEntries', () => {
  it('flags only open, undated items untouched for over 30 days', () => {
    const old = item({ moved_at: '2026-05-01T00:00:00Z' });
    const dated = item({ moved_at: '2026-05-01T00:00:00Z', due_date: '2026-07-01' });
    expect(quietItems([old, dated, item()], NOW)).toEqual([old]);
  });
  it('mixes items and tasks by date and drops done or far ones', () => {
    const entries = dueEntries(
      [item({ id: 'a', due_date: '2026-06-17' }), item({ due_date: '2026-06-30' })],
      [task({ id: 'b', due_date: '2026-06-10' }), task({ status: 'hecho', due_date: '2026-06-10' })],
      TODAY,
    );
    expect(entries.map((e) => [e.key, e.late])).toEqual([['b', true], ['a', false]]);
  });
});

describe('signals', () => {
  it('judges rhythms by the last sign and queues by what is left', () => {
    expect(judgeSignal(signal(), NOW)).toEqual({ late: false, days: 1 });
    expect(judgeSignal(signal({ last_at: '2026-06-10T12:00:00Z' }), NOW)).toEqual({ late: true, days: 5 });
    expect(judgeSignal(signal({ last_at: null }), NOW)).toEqual({ late: true, days: null });
    expect(judgeSignal(signal({ kind: 'cola', every_days: 7, covers_until: '2026-06-20' }), NOW)).toEqual({ late: true, days: 5 });
    expect(judgeSignal(signal({ kind: 'cola', every_days: 7, covers_until: '2026-06-30' }), NOW).late).toBe(false);
  });
  it('lists reported trouble first even when it ran on time', () => {
    const list = [signal({ id: 'late', last_at: null }), signal({ id: 'ok' }), signal({ id: 'bad', kind: 'robot', alert: 'x' })];
    expect(brokenSignals(list, NOW).map((s) => s.id)).toEqual(['bad', 'late']);
  });
});

describe('planSync', () => {
  const known = (id: string, ref: string, title: string, status: FunnelItem['status'] = 'abierto') => ({ id, ref, title, detail: null, status });
  const incoming = (ref: string, title: string, detail: string | null = null) => ({ ref, title, detail, owner: 'admin' as const });

  it('creates what is new and closes what left the notes', () => {
    const plan = planSync([known('1', 'a', 'Cargar fotos nuevas')], [incoming('b', 'Pagar dominio')]);
    expect(plan.create.map((i) => i.ref)).toEqual(['b']);
    expect(plan.close).toEqual(['1']);
  });
  it('follows a reworded line instead of closing and reopening it', () => {
    const plan = planSync([known('1', 'a', 'Subir catálogo nuevo al Drive')], [incoming('b', 'Subir catalogo nuevo al Drive (falta tapa)')]);
    expect(plan).toEqual({ create: [], close: [], closedInHub: [], update: [{ id: '1', ref: 'b', detail: null }] });
  });
  it('never reopens what was closed in the hub, but reports it', () => {
    const plan = planSync([known('1', 'a', 'Algo', 'hecho'), known('2', 'b', 'Nota', 'descartado')], [incoming('a', 'Algo'), incoming('b', 'Nota')]);
    expect(plan).toEqual({ create: [], update: [], close: [], closedInHub: ['Algo'] });
  });
  it('does nothing when nothing changed', () => {
    expect(planSync([known('1', 'a', 'Algo')], [incoming('a', 'Algo'), incoming('a', 'Algo')])).toEqual({
      create: [], update: [], close: [], closedInHub: [],
    });
  });
  it('ignores accents and short words when comparing', () => {
    expect(similarity('Revisión de la pauta', 'revision pauta')).toBe(1);
    expect(similarity('a b', 'a b')).toBe(0);
  });
});

describe('parseIngest', () => {
  it('fills defaults', () => {
    expect(parseIngest({ items: [{ title: ' Ver esto ' }], signals: [{ id: 'radar' }] })).toEqual({
      sync: [], ops: [],
      items: [{ title: 'Ver esto', detail: null, brand: null, owner: 'admin', due: null, priority: 2, source: 'sistema' }],
      signals: [{ id: 'radar', alive: true, alert: null }],
    });
  });
  it('rejects a synced list without items, which would close everything', () => {
    expect(() => parseIngest({ sync: [{ scope: 'historial:acme' }] })).toThrow('sync.0.items');
  });
  it.each([
    [{ items: [{ title: '' }] }, 'items.0.title'],
    [{ items: [{ title: 'x', owner: 'jefe' }] }, 'items.0.owner'],
    [{ ops: [{ id: 'nope' }] }, 'ops.0.id'],
    [{ signals: 'x' }, 'signals'],
    [null, 'body'],
  ])('names the bad field in %j', (body, field) => {
    expect(() => parseIngest(body)).toThrow(field);
  });
});

describe('buildBrief', () => {
  const base = { tasks: [], signals: [], brandNames: new Map([['acme', 'Acme']]), hubUrl: 'https://hub.test/x', now: NOW };

  it('says so when there is nothing', () => {
    const brief = buildBrief({ ...base, items: [] });
    expect(brief.subject).toBe('Motib hoy 15/6: nada urgente para vos');
    expect(brief.text).not.toContain('PARA VOS HOY');
  });
  it('shows focus, trouble and dates once each, escaping the HTML', () => {
    const focus = item({ title: 'Llamar <ya>', brand_id: 'acme', due_date: TODAY });
    const brief = buildBrief({
      ...base,
      items: [focus, item({ source: 'barrido', title: 'Idea', owner: 'claude' })],
      signals: [signal({ label: 'Respaldo', last_at: null })],
    });
    expect(brief.subject).toBe('Motib hoy 15/6: 1 cosa para vos, 1 para revisar');
    expect(brief.text.match(/Llamar/g)).toHaveLength(1);
    expect(brief.text).toContain('Respaldo: todavía sin señal');
    expect(brief.text).toContain('PROPUESTAS DEL BARRIDO\n- Idea');
    expect(brief.html).toContain('Acme: Llamar &lt;ya&gt;');
  });
  it('keeps proposals and quiet items for Mondays', () => {
    const brief = buildBrief({ ...base, now: new Date('2026-06-16T12:00:00Z'), items: [item({ source: 'barrido', owner: 'claude' })] });
    expect(brief.text).not.toContain('PROPUESTAS');
  });
});
