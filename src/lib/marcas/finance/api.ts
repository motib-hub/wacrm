import type { SupabaseClient } from '@supabase/supabase-js';
import { firstDay } from '../months';
import type {
  Expense, ExpenseInput, FinanceData, FinanceSettings, FxRate, Invoice, InvoiceInput, Payment, PaymentInput, Plan, PlanInput,
} from './types';

/** Data access with the caller's session: RLS (074_motib_finance) decides. */

const PLAN_COLUMNS =
  'id, brand_id, name, kind, status, amount, currency, starts_on, ends_on, payer, invoiced, scope, note, adjust_note, next_adjust_on';
const PAYMENT_COLUMNS = 'id, plan_id, brand_id, client_name, month, amount_ars, paid_on, note';
const INVOICE_COLUMNS = 'id, brand_id, client_name, number, month, issued_on, amount_ars, refund, note';
const EXPENSE_COLUMNS = 'id, label, amount, currency, starts_on, ends_on, confirmed, note';
const SETTINGS_COLUMNS = 'payment_details, tax_category, tax_cap, tax_invoiced, tax_as_of';

const NO_SETTINGS: FinanceSettings = { payment_details: null, tax_category: null, tax_cap: null, tax_invoiced: null, tax_as_of: null };

function unwrap<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

/** The row a write returned; none means RLS or a stale id refused it. */
function one<T>(result: { data: unknown; error: { message: string } | null }): T {
  const rows = unwrap<T[]>(result);
  if (!rows[0]) throw new Error('not found');
  return rows[0];
}

export async function fetchFinance(db: SupabaseClient): Promise<FinanceData> {
  const [plans, payments, invoices, expenses, fx, settings] = await Promise.all([
    db.from('marcas_plans').select(PLAN_COLUMNS).order('starts_on', { ascending: false }),
    db.from('marcas_payments').select(PAYMENT_COLUMNS).order('month', { ascending: false }).limit(1000),
    db.from('marcas_invoices').select(INVOICE_COLUMNS).order('issued_on', { ascending: false }).limit(1000),
    db.from('marcas_expenses').select(EXPENSE_COLUMNS).order('created_at'),
    db.from('marcas_fx').select('month, ars_per_usd').order('month'),
    db.from('marcas_finance_settings').select(SETTINGS_COLUMNS).limit(1),
  ]);
  return {
    plans: unwrap<Plan[]>(plans),
    payments: unwrap<Payment[]>(payments),
    invoices: unwrap<Invoice[]>(invoices),
    expenses: unwrap<Expense[]>(expenses),
    fx: unwrap<FxRate[]>(fx),
    settings: unwrap<FinanceSettings[]>(settings)[0] ?? NO_SETTINGS,
  };
}

export async function createPlan(db: SupabaseClient, plan: PlanInput): Promise<Plan> {
  return one(await db.from('marcas_plans').insert(plan).select(PLAN_COLUMNS));
}

export async function updatePlan(db: SupabaseClient, id: string, patch: Partial<PlanInput>): Promise<Plan> {
  return one(await db.from('marcas_plans').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).select(PLAN_COLUMNS));
}

export async function deletePlan(db: SupabaseClient, id: string): Promise<void> {
  unwrap(await db.from('marcas_plans').delete().eq('id', id));
}

export async function createPayment(db: SupabaseClient, payment: PaymentInput): Promise<Payment> {
  return one(await db.from('marcas_payments').insert(payment).select(PAYMENT_COLUMNS));
}

export async function updatePayment(db: SupabaseClient, id: string, patch: Partial<Pick<Payment, 'amount_ars' | 'paid_on'>>): Promise<Payment> {
  return one(await db.from('marcas_payments').update(patch).eq('id', id).select(PAYMENT_COLUMNS));
}

export async function deletePayment(db: SupabaseClient, id: string): Promise<void> {
  unwrap(await db.from('marcas_payments').delete().eq('id', id));
}

/** Months already collected follow the plan that covers them now. */
export async function movePayments(db: SupabaseClient, fromPlan: string, toPlan: string, month: string): Promise<void> {
  unwrap(await db.from('marcas_payments').update({ plan_id: toPlan }).eq('plan_id', fromPlan).gte('month', firstDay(month)));
}

export async function createInvoice(db: SupabaseClient, invoice: InvoiceInput): Promise<Invoice> {
  return one(await db.from('marcas_invoices').insert(invoice).select(INVOICE_COLUMNS));
}

export async function deleteInvoice(db: SupabaseClient, id: string): Promise<void> {
  unwrap(await db.from('marcas_invoices').delete().eq('id', id));
}

export async function createExpense(db: SupabaseClient, expense: ExpenseInput): Promise<Expense> {
  return one(await db.from('marcas_expenses').insert(expense).select(EXPENSE_COLUMNS));
}

export async function updateExpense(db: SupabaseClient, id: string, patch: Partial<ExpenseInput>): Promise<Expense> {
  return one(await db.from('marcas_expenses').update(patch).eq('id', id).select(EXPENSE_COLUMNS));
}

export async function deleteExpense(db: SupabaseClient, id: string): Promise<void> {
  unwrap(await db.from('marcas_expenses').delete().eq('id', id));
}

export async function saveRate(db: SupabaseClient, month: string, ars_per_usd: number): Promise<FxRate> {
  return one(
    await db
      .from('marcas_fx')
      .upsert({ month: firstDay(month), ars_per_usd, updated_at: new Date().toISOString() })
      .select('month, ars_per_usd'),
  );
}

export async function saveSettings(db: SupabaseClient, patch: Partial<FinanceSettings>): Promise<FinanceSettings> {
  return one(
    await db
      .from('marcas_finance_settings')
      .upsert({ id: 1, ...patch, updated_at: new Date().toISOString() })
      .select(SETTINGS_COLUMNS),
  );
}
