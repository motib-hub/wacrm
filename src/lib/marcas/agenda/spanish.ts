import { monthLabel } from '../months';
import type { AgendaEntry } from './types';

/**
 * An agenda entry as one line of the morning mail (Spanish only, like the
 * rest of it). No amounts: a mail travels further than the hub.
 */
export function agendaLine(entry: AgendaEntry, brandName: string | null): string {
  const about = brandName ? `${brandName}: ` : '';
  const day = `${Number(entry.date.slice(8, 10))}/${Number(entry.date.slice(5, 7))}`;
  switch (entry.origin) {
    case 'cobros': {
      const month = monthLabel(entry.month!, 'es-AR').split(' ')[0];
      return brandName ? `${about}falta cobrar ${month}` : `Falta cobrar ${month} a ${entry.count} clientes`;
    }
    case 'renovacion':
      return `${about}termina «${entry.title}», hablar la renovación (último mes: ${monthLabel(entry.date.slice(0, 7), 'es-AR').split(' ')[0]})`;
    case 'ajuste':
      return `${about}ajuste de precio de «${entry.title}» (${day})`;
    default:
      return `${about}${entry.title} (${entry.late ? 'venció el ' : ''}${day})`;
  }
}
