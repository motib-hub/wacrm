import { monthLabel, monthOf } from '../months';
import { toArs } from './rules';
import type { Plan } from './types';

/**
 * The monthly "it's time to pay" WhatsApp (pure; finance.test.ts), in the
 * format clients already know. Always Spanish: it is for them.
 */

const thousands = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const capitalized = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function chargeMessage(input: {
  plan: Pick<Plan, 'amount' | 'currency'>;
  /** "2026-12" */
  month: string;
  /** Today's dollar; only for plans in dollars. */
  rate: number | null;
  today: string;
  paymentDetails: string | null;
}): string | null {
  const { plan, month, rate, today, paymentDetails } = input;
  const total = toArs(plan.amount, plan.currency, rate);
  if (total === null) return null;
  const name = capitalized(monthLabel(monthOf(month), 'es-AR').split(' ')[0]);
  const [y, m, d] = today.split('-');
  return [
    plan.currency === 'USD'
      ? `https://dolarhoy.com/\n\n${d}/${m}/${y.slice(2)} Cotización dólarB: $${thousands(rate!)}\nMonto en dólares: ${thousands(plan.amount)} USD`
      : null,
    `*${name} = $${thousands(total)}*`,
    paymentDetails?.trim() || null,
  ]
    .filter(Boolean)
    .join('\n\n');
}
