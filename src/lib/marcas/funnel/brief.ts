import { agendaLine } from '../agenda/spanish';
import type { AgendaEntry } from '../agenda/types';
import { argentinaDate } from '../instagram/tally';
import type { MarcasTask } from '../types';
import { brokenSignals, dueEntries, focusItems, isActive, quietItems } from './rules';
import type { FunnelItem, SignalStatus } from './types';

/**
 * The morning mail (pure; brief.test.ts): short on purpose, one screen on
 * a phone. Spanish only — it goes to the agency's owner, not to accounts.
 */

export interface BriefInput {
  items: FunnelItem[];
  tasks: MarcasTask[];
  signals: SignalStatus[];
  /** Dates whose notice is open (agenda/rules.ts, agendaNotices). */
  agenda?: AgendaEntry[];
  /** How many things the hub is asking (questions/rules.ts). Only the number: they can carry amounts. */
  questions?: number;
  brandNames: Map<string, string>;
  hubUrl: string;
  now: Date;
}

export interface Brief {
  subject: string;
  text: string;
  html: string;
}

interface Section {
  title: string;
  lines: string[];
}

const DUE_MAX = 6;
const BROKEN_MAX = 6;
const AGENDA_MAX = 6;

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const shortDate = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function capped(lines: string[], max: number): string[] {
  return lines.length > max ? [...lines.slice(0, max), `y ${lines.length - max} más en el hub`] : lines;
}

export function buildBrief({ items, tasks, signals, agenda = [], questions = 0, brandNames, hubUrl, now }: BriefInput): Brief {
  const today = argentinaDate(now);
  const isMonday = new Date(`${today}T12:00:00Z`).getUTCDay() === 1;
  const withBrand = (title: string, brandId: string | null) =>
    brandId ? `${brandNames.get(brandId) ?? brandId}: ${title}` : title;

  const focus = focusItems(items, today);
  const focusIds = new Set(focus.map((i) => i.id));
  const broken = brokenSignals(signals, now).map((s) => {
    if (s.alert) return `${s.label}: ${s.alert}`;
    if (s.kind === 'cola') {
      return s.days === null || s.days < 0 ? `${s.label}: sin nada cargado` : `${s.label}: queda hasta el ${shortDate(s.covers_until!)}`;
    }
    return s.days === null ? `${s.label}: todavía sin señal` : `${s.label}: hace ${plural(s.days, 'día', 'días')}`;
  });
  const due = dueEntries(items, tasks, today)
    .filter((d) => !focusIds.has(d.key))
    .map((d) => `${withBrand(d.title, d.brandId)} (${d.late ? 'venció el ' : d.date === today ? 'hoy, ' : ''}${shortDate(d.date)})`);

  const sections: Section[] = [
    { title: 'Para vos hoy', lines: focus.map((i) => withBrand(i.title, i.brand_id)) },
    { title: 'La app te pregunta', lines: questions > 0 ? [`${plural(questions, 'dato', 'datos')} por confirmar, con un toque en el Resumen`] : [] },
    { title: 'Roto o cortado', lines: capped(broken, BROKEN_MAX) },
    { title: 'Vence', lines: capped(due, DUE_MAX) },
    {
      title: 'Agenda',
      lines: capped(agenda.map((e) => agendaLine(e, e.brandId ? (brandNames.get(e.brandId) ?? e.brandId) : null)), AGENDA_MAX),
    },
  ];
  if (isMonday) {
    const ideas = items.filter((i) => i.source === 'barrido' && i.status === 'abierto');
    sections.push({ title: 'Propuestas del barrido', lines: ideas.slice(0, 3).map((i) => withBrand(i.title, i.brand_id)) });
    const quiet = quietItems(items, now);
    sections.push({
      title: 'Quieto hace más de 30 días: ¿se hace, se agenda o se descarta?',
      lines: capped(quiet.map((i) => withBrand(i.title, i.brand_id)), 5),
    });
  }
  const shown = sections.filter((s) => s.lines.length > 0);

  const active = items.filter((i) => isActive(i, today));
  const count = (owner: FunnelItem['owner']) => active.filter((i) => i.owner === owner).length;
  const footer = `Abiertos: ${count('admin')} tuyos · ${count('claude')} de Claude · ${count('equipo')} del equipo · ${count('cliente')} esperando al cliente.`;

  const parts = [
    focus.length > 0 ? plural(focus.length, 'cosa para vos', 'cosas para vos') : 'nada urgente para vos',
    broken.length > 0 ? `${broken.length} para revisar` : null,
  ].filter(Boolean);
  const subject = `Motib hoy ${shortDate(today)}: ${parts.join(', ')}`;

  const text = [...shown.map((s) => `${s.title.toUpperCase()}\n${s.lines.map((l) => `- ${l}`).join('\n')}`), footer, hubUrl].join('\n\n');
  const html = [
    '<div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#1a1a1a;font-size:15px;line-height:1.5">',
    ...shown.map(
      (s) =>
        `<h2 style="font-size:15px;margin:22px 0 6px">${escapeHtml(s.title)}</h2>` +
        `<ul style="margin:0;padding-left:18px">${s.lines.map((l) => `<li style="margin:4px 0">${escapeHtml(l)}</li>`).join('')}</ul>`,
    ),
    `<p style="margin:24px 0 12px;color:#666;font-size:13px">${escapeHtml(footer)}</p>`,
    `<p><a href="${escapeHtml(hubUrl)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px">Abrir el hub</a></p>`,
    '</div>',
  ].join('');
  return { subject, text, html };
}
