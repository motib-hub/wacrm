import type { MarcasRole } from './types';

/**
 * The pages of the Marcas module, in menu order. One list feeds both the
 * hub sidebar and the tabs on top of every Marcas page, so the two can
 * never disagree. Labels live under `Hub.marcas.<key>`.
 * `adminOnly` only hides the link: what keeps the team out is RLS.
 */
export const MARCAS_SECTIONS = [
  { key: 'summary', href: '/marcas/resumen' },
  { key: 'funnel', href: '/marcas/pendientes' },
  { key: 'clients', href: '/marcas' },
  { key: 'tasks', href: '/marcas/tareas' },
  { key: 'content', href: '/marcas/contenido' },
  { key: 'agenda', href: '/marcas/agenda', adminOnly: true },
  { key: 'finance', href: '/marcas/finanzas', adminOnly: true },
] as const;

export type MarcasSectionKey = (typeof MARCAS_SECTIONS)[number]['key'];

export const MARCAS_SECTION_HREFS: readonly string[] = MARCAS_SECTIONS.map((s) => s.href);

export type MarcasSection = (typeof MARCAS_SECTIONS)[number];

/** The sections a role sees, in menu order. */
export function sectionsFor(role: MarcasRole | null): MarcasSection[] {
  return MARCAS_SECTIONS.filter((s) => role === 'admin' || !('adminOnly' in s));
}
