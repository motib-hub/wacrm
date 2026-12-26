-- ============================================================
-- 074_motib_finance.sql — fork-only (Motib): the agency's money
--
--   marcas_plans             what was agreed with a brand, or proposed:
--                            amount, currency, from which month to which.
--                            A price change is a new row, so past months
--                            keep the price they had.
--   marcas_payments          what came in, always in pesos. One per plan
--                            and month; older income has no plan.
--   marcas_invoices          what was invoiced (issued ≠ collected).
--   marcas_expenses          what goes out every month, with a range.
--   marcas_fx                the dollar used for each month.
--   marcas_finance_settings  one row: where clients pay, and the tax
--                            regime's figures as last read from ARCA.
--
-- Admin only, in the database itself: `equipo` must never read a price.
-- 064 grants new tables to `authenticated` by default, hence the
-- explicit REVOKE. No data here: this repo is public.
-- Idempotent.
-- ============================================================

CREATE TABLE IF NOT EXISTS marcas_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id TEXT NOT NULL REFERENCES marcas_brands(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  kind TEXT NOT NULL DEFAULT 'mensual' CHECK (kind IN ('mensual', 'proyecto')),
  status TEXT NOT NULL DEFAULT 'propuesto' CHECK (status IN ('propuesto', 'acordado')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD')),
  -- Months, stored as their first day. ends_on is the last month covered.
  starts_on DATE NOT NULL CHECK (extract(day FROM starts_on) = 1),
  ends_on DATE CHECK (ends_on IS NULL OR extract(day FROM ends_on) = 1),
  payer TEXT CHECK (payer IS NULL OR length(payer) <= 120),
  -- NULL = nobody confirmed whether this one is invoiced.
  invoiced BOOLEAN,
  scope TEXT CHECK (scope IS NULL OR length(scope) <= 4000),
  note TEXT CHECK (note IS NULL OR length(note) <= 2000),
  adjust_note TEXT CHECK (adjust_note IS NULL OR length(adjust_note) <= 300),
  next_adjust_on DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_on IS NULL OR ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS marcas_plans_brand ON marcas_plans (brand_id, starts_on);

CREATE TABLE IF NOT EXISTS marcas_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID REFERENCES marcas_plans(id) ON DELETE SET NULL,
  brand_id TEXT REFERENCES marcas_brands(id) ON DELETE SET NULL,
  -- Kept as text too: former clients have no brand in the hub.
  client_name TEXT NOT NULL CHECK (length(btrim(client_name)) BETWEEN 1 AND 120),
  month DATE NOT NULL CHECK (extract(day FROM month) = 1),
  amount_ars NUMERIC(14, 2) NOT NULL CHECK (amount_ars >= 0),
  -- NULL = paid, but nobody wrote down the day.
  paid_on DATE,
  note TEXT CHECK (note IS NULL OR length(note) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (plan_id, month)
);
CREATE INDEX IF NOT EXISTS marcas_payments_month ON marcas_payments (month);

CREATE TABLE IF NOT EXISTS marcas_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id TEXT REFERENCES marcas_brands(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL CHECK (length(btrim(client_name)) BETWEEN 1 AND 120),
  number INTEGER UNIQUE CHECK (number > 0),
  -- The month it charges for, which is not always the month it was issued.
  month DATE NOT NULL CHECK (extract(day FROM month) = 1),
  issued_on DATE NOT NULL,
  amount_ars NUMERIC(14, 2) NOT NULL CHECK (amount_ars >= 0),
  -- Money given back for something paid on the client's behalf, not income.
  refund BOOLEAN NOT NULL DEFAULT FALSE,
  note TEXT CHECK (note IS NULL OR length(note) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS marcas_invoices_month ON marcas_invoices (month);

CREATE TABLE IF NOT EXISTS marcas_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 120),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD')),
  starts_on DATE NOT NULL CHECK (extract(day FROM starts_on) = 1),
  ends_on DATE CHECK (ends_on IS NULL OR extract(day FROM ends_on) = 1),
  -- FALSE = the best figure known, still to be checked.
  confirmed BOOLEAN NOT NULL DEFAULT TRUE,
  note TEXT CHECK (note IS NULL OR length(note) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_on IS NULL OR ends_on >= starts_on)
);

CREATE TABLE IF NOT EXISTS marcas_fx (
  month DATE PRIMARY KEY CHECK (extract(day FROM month) = 1),
  ars_per_usd NUMERIC(12, 2) NOT NULL CHECK (ars_per_usd > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marcas_finance_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  -- Goes at the end of every "it's time to pay" message.
  payment_details TEXT CHECK (payment_details IS NULL OR length(payment_details) <= 1000),
  tax_category TEXT CHECK (tax_category IS NULL OR length(tax_category) <= 5),
  tax_cap NUMERIC(14, 2) CHECK (tax_cap IS NULL OR tax_cap > 0),
  -- What ARCA counted, and on which day: invoices after it are added.
  tax_invoiced NUMERIC(14, 2) CHECK (tax_invoiced IS NULL OR tax_invoiced >= 0),
  tax_as_of DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO marcas_finance_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['marcas_plans', 'marcas_payments', 'marcas_invoices', 'marcas_expenses', 'marcas_fx', 'marcas_finance_settings'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.marcas_role() = ''admin'') WITH CHECK (public.marcas_role() = ''admin'')',
      t || '_admin', t);
  END LOOP;
END $$;
