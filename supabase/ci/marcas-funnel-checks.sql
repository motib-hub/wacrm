-- Fork-only: 074_motib_funnel. The notes behind the funnel hold money and
-- client conversations, so what `equipo` can see is asserted, not assumed.
BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('c0000000-0000-4000-8000-0000000000a1', 'funnel-admin@ci.test'),
  ('c0000000-0000-4000-8000-0000000000a2', 'funnel-team@ci.test'),
  ('c0000000-0000-4000-8000-0000000000a3', 'funnel-outsider@ci.test');
INSERT INTO marcas_members (user_id, role, display_name) VALUES
  ('c0000000-0000-4000-8000-0000000000a1', 'admin', 'Admin'),
  ('c0000000-0000-4000-8000-0000000000a2', 'equipo', 'Team');
INSERT INTO marcas_brands (id, name, team_visible) VALUES ('ci-open', 'Open', TRUE), ('ci-hidden', 'Hidden', FALSE);
INSERT INTO marcas_items (title, owner, brand_id) VALUES
  ('admin on open', 'admin', 'ci-open'),
  ('team on open', 'equipo', 'ci-open'),
  ('team on hidden', 'equipo', 'ci-hidden'),
  ('team general', 'equipo', NULL);
INSERT INTO marcas_signals (id, label, kind, every_days) VALUES ('ci-signal', 'Signal', 'ritmo', 1);

CREATE FUNCTION pg_temp.expect(label TEXT, got BIGINT, wanted BIGINT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF got IS DISTINCT FROM wanted THEN RAISE EXCEPTION '%: got %, expected %', label, got, wanted; END IF;
END $$;

SET LOCAL ROLE authenticated;

SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000a1","role":"authenticated"}', TRUE);
SELECT pg_temp.expect('admin items', (SELECT count(*) FROM marcas_items), 4);
SELECT pg_temp.expect('admin signals', (SELECT count(*) FROM marcas_signal_status() WHERE id = 'ci-signal'), 1);

SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000a2","role":"authenticated"}', TRUE);
SELECT pg_temp.expect('team items', (SELECT count(*) FROM marcas_items), 2);
SELECT pg_temp.expect('team signals', (SELECT count(*) FROM marcas_signal_status()), 0);
INSERT INTO marcas_items (title, owner, brand_id) VALUES ('team asks', 'admin', 'ci-open');
SELECT pg_temp.expect('team sees what it captured', (SELECT count(*) FROM marcas_items), 3);
UPDATE marcas_items SET status = 'hecho';
SELECT pg_temp.expect('team closes only its own work', (SELECT count(*) FROM marcas_items WHERE status = 'hecho'), 2);
DO $$ BEGIN
  INSERT INTO marcas_items (title, brand_id) VALUES ('x', 'ci-hidden');
  RAISE EXCEPTION 'team wrote to a brand it cannot see';
EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;

SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000a3","role":"authenticated"}', TRUE);
SELECT pg_temp.expect('outsider items', (SELECT count(*) FROM marcas_items), 0);
SELECT pg_temp.expect('outsider signals', (SELECT count(*) FROM marcas_signal_status()), 0);

RESET ROLE;
DO $$ BEGIN
  IF has_table_privilege('anon', 'public.marcas_items', 'SELECT')
     OR has_table_privilege('authenticated', 'public.marcas_briefs', 'SELECT')
     OR has_table_privilege('authenticated', 'public.marcas_integrations', 'SELECT') THEN
    RAISE EXCEPTION 'a private Marcas table is readable';
  END IF;
END $$;

ROLLBACK;
