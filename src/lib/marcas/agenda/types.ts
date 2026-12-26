/**
 * Agenda (fork-only, 074_motib_agenda): dates nobody should have to
 * remember. Only the ones the hub can't work out are stored.
 */

export const DATE_KINDS = ['plata', 'cliente', 'tecnico', 'contenido'] as const;
export type DateKind = (typeof DATE_KINDS)[number];

export const DATE_REPEATS = ['no', 'mensual', 'anual'] as const;
export type DateRepeats = (typeof DATE_REPEATS)[number];

export interface AgendaDate {
  id: string;
  brand_id: string | null;
  title: string;
  detail: string | null;
  kind: DateKind;
  due_on: string;
  notice_days: number;
  repeats: DateRepeats;
  done_at: string | null;
}

export type AgendaDateInput = Omit<AgendaDate, 'id' | 'done_at'>;

/** Where an entry comes from: typed in, or derived from another module. */
export type AgendaOrigin = 'fecha' | 'pendiente' | 'cola' | 'renovacion' | 'ajuste' | 'cobros';

export interface AgendaEntry {
  key: string;
  origin: AgendaOrigin;
  kind: DateKind;
  /** What it is about: the title, the plan's name or the queue's. */
  title: string;
  detail: string | null;
  brandId: string | null;
  date: string;
  /** Overdue. */
  late: boolean;
  /** Its notice window is open: time to do something about it. */
  open: boolean;
  /** The month a `cobros` entry is about, and how many are missing. */
  month?: string;
  count?: number;
  /** The stored row, for the ones that can be edited. */
  row?: AgendaDate;
}
