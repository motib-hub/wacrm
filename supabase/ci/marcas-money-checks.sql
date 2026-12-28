-- Fork-only: 074_motib_finance, 074_motib_agenda and 074_motib_questions.
-- Prices, dates and answers are for admins: that the team reads nothing is asserted, not assumed.
BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('c0000000-0000-4000-8000-0000000000b1', 'money-admin@ci.test'),
  ('c0000000-0000-4000-8000-0000000000b2', 'money-team@ci.test'),
  ('c0000000-0000-4000-8000-0000000000b3', 'money-outsider@ci.test');
INSERT INTO marcas_members (user_id, role, display_name) VALUES
  ('c0000000-0000-4000-8000-0000000000b1', 'admin', 'Admin'),
  ('c0000000-0000-4000-8000-0000000000b2', 'equipo', 'Team');
-- Visible to the team on purpose: even then its prices are not.
INSERT INTO marcas_brands (id, name, team_visible) VALUES ('ci-money', 'Money', TRUE);
INSERT INTO marcas_plans (id, brand_id, name, amount, starts_on)
  VALUES ('c0000000-0000-4000-8000-0000000000c1', 'ci-money', 'Plan', 100, '2026-01-01');
INSERT INTO marcas_payments (plan_id, brand_id, client_name, month, amount_ars)
  VALUES ('c0000000-0000-4000-8000-0000000000c1', 'ci-money', 'Money', '2026-01-01', 100);
INSERT INTO marcas_invoices (brand_id, client_name, month, issued_on, amount_ars)
  VALUES ('ci-money', 'Money', '2026-01-01', '2026-01-05', 100);
INSERT INTO marcas_expenses (label, amount, starts_on) VALUES ('Expense', 10, '2026-01-01');
INSERT INTO marcas_fx (month, ars_per_usd) VALUES ('2001-01-01', 1);
INSERT INTO marcas_dates (brand_id, title, due_on) VALUES ('ci-money', 'Date', '2026-01-01');
INSERT INTO marcas_answers (key, answer) VALUES ('factura:ci-money:2026-01', 'sin-factura');

CREATE FUNCTION pg_temp.visible() RETURNS BIGINT LANGUAGE sql AS $$
  SELECT (SELECT count(*) FROM marcas_plans) + (SELECT count(*) FROM marcas_payments)
       + (SELECT count(*) FROM marcas_invoices) + (SELECT count(*) FROM marcas_expenses)
       + (SELECT count(*) FROM marcas_fx) + (SELECT count(*) FROM marcas_finance_settings)
       + (SELECT count(*) FROM marcas_dates) + (SELECT count(*) FROM marcas_answers)
$$;
CREATE FUNCTION pg_temp.expect(label TEXT, got BIGINT, wanted BIGINT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF got IS DISTINCT FROM wanted THEN RAISE EXCEPTION '%: got %, expected %', label, got, wanted; END IF;
END $$;

SET LOCAL ROLE authenticated;

SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000b1","role":"authenticated"}', TRUE);
SELECT pg_temp.expect('admin reads every table', (
  SELECT count(*) FROM (
    SELECT 1 FROM marcas_plans WHERE brand_id = 'ci-money' UNION ALL SELECT 1 FROM marcas_payments WHERE brand_id = 'ci-money'
    UNION ALL SELECT 1 FROM marcas_invoices WHERE brand_id = 'ci-money' UNION ALL SELECT 1 FROM marcas_expenses WHERE label = 'Expense'
    UNION ALL SELECT 1 FROM marcas_fx WHERE month = '2001-01-01' UNION ALL SELECT 1 FROM marcas_finance_settings
    UNION ALL SELECT 1 FROM marcas_dates WHERE brand_id = 'ci-money'
    UNION ALL SELECT 1 FROM marcas_answers WHERE key = 'factura:ci-money:2026-01') q), 8);

SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000b2","role":"authenticated"}', TRUE);
SELECT pg_temp.expect('team reads nothing', pg_temp.visible(), 0);
DO $$ BEGIN
  INSERT INTO marcas_expenses (label, amount, starts_on) VALUES ('x', 1, '2026-01-01');
  RAISE EXCEPTION 'team wrote an expense';
EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN
  INSERT INTO marcas_dates (title, due_on) VALUES ('x', '2026-01-01');
  RAISE EXCEPTION 'team wrote a date';
EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN
  INSERT INTO marcas_answers (key, answer) VALUES ('fin:x', 'x');
  RAISE EXCEPTION 'team wrote an answer';
EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;

SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000b3","role":"authenticated"}', TRUE);
SELECT pg_temp.expect('outsider reads nothing', pg_temp.visible(), 0);

RESET ROLE;
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['marcas_plans', 'marcas_payments', 'marcas_invoices', 'marcas_expenses', 'marcas_fx', 'marcas_finance_settings', 'marcas_dates', 'marcas_answers'] LOOP
    IF has_table_privilege('anon', 'public.' || t, 'SELECT') THEN RAISE EXCEPTION '% is readable without a session', t; END IF;
  END LOOP;
END $$;

ROLLBACK;
