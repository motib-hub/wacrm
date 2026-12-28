/**
 * Finanzas (fork-only, 074_motib_finance): what was agreed, what came in,
 * what was invoiced and what goes out. Admin only, by RLS. Shapes mirror
 * the tables; months are stored as their first day ("2026-12-01").
 */

export type Currency = 'ARS' | 'USD';
export type PlanKind = 'mensual' | 'proyecto';
export type PlanStatus = 'propuesto' | 'acordado';

export interface Plan {
  id: string;
  brand_id: string;
  name: string;
  kind: PlanKind;
  status: PlanStatus;
  amount: number;
  currency: Currency;
  starts_on: string;
  /** Last month covered; null = nobody wrote down when it ends. */
  ends_on: string | null;
  payer: string | null;
  /** null = nobody confirmed whether it is invoiced. */
  invoiced: boolean | null;
  scope: string | null;
  note: string | null;
  adjust_note: string | null;
  next_adjust_on: string | null;
}

export interface Payment {
  id: string;
  plan_id: string | null;
  brand_id: string | null;
  client_name: string;
  month: string;
  amount_ars: number;
  /** null = paid, but nobody wrote down the day. */
  paid_on: string | null;
  note: string | null;
}

export interface Invoice {
  id: string;
  brand_id: string | null;
  client_name: string;
  number: number | null;
  month: string;
  issued_on: string;
  amount_ars: number;
  refund: boolean;
  note: string | null;
}

export interface Expense {
  id: string;
  label: string;
  amount: number;
  currency: Currency;
  starts_on: string;
  ends_on: string | null;
  confirmed: boolean;
  note: string | null;
}

export interface FxRate {
  month: string;
  ars_per_usd: number;
}

export interface FinanceSettings {
  payment_details: string | null;
  tax_category: string | null;
  tax_cap: number | null;
  tax_invoiced: number | null;
  tax_as_of: string | null;
}

/** Everything the module works with, read at once: it is small. */
export interface FinanceData {
  plans: Plan[];
  payments: Payment[];
  invoices: Invoice[];
  expenses: Expense[];
  fx: FxRate[];
  settings: FinanceSettings;
  /** "brand:2026-07": months someone said have no invoice (questions/rules.ts). */
  waivedInvoices?: string[];
}

export type PlanInput = Omit<Plan, 'id'>;
export type PaymentInput = Omit<Payment, 'id'>;
export type InvoiceInput = Omit<Invoice, 'id'>;
export type ExpenseInput = Omit<Expense, 'id'>;
