/**
 * Calendar months as "YYYY-MM" (pure; months.test.ts). The database keeps
 * them as their first day; everything else compares the short form.
 */

export const monthOf = (date: string): string => date.slice(0, 7);

/** A month field without native support is a plain text box: check it. */
export const isMonth = (value: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

export const firstDay = (month: string): string => `${month}-01`;

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Every month between two, both included. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to; m = shiftMonth(m, 1)) out.push(m);
  return out;
}

/** Same day `by` months later, or that month's last day when it is shorter. */
export function sameDayNextMonth(date: string, by = 1): string {
  const month = shiftMonth(monthOf(date), by);
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${String(Math.min(Number(date.slice(8, 10)), last)).padStart(2, '0')}`;
}

/** "diciembre de 2026" (long), "diciembre" (name) or "dic" (short), in the reader's language. */
export function monthLabel(month: string, locale: string, style: 'long' | 'name' | 'short' = 'long'): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
    timeZone: 'UTC',
    month: style === 'short' ? 'short' : 'long',
    ...(style === 'long' ? { year: 'numeric' as const } : {}),
  });
}
