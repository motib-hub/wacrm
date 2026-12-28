-- Fork-only: 074_motib_brand_file. The team reads its brands' file minus what is admin only; nobody else reads any.
BEGIN;
INSERT INTO auth.users (id, email) VALUES
  ('c0000000-0000-4000-8000-0000000000d1', 'file-admin@ci.test'),
  ('c0000000-0000-4000-8000-0000000000d2', 'file-team@ci.test'),
  ('c0000000-0000-4000-8000-0000000000d3', 'file-outsider@ci.test');
INSERT INTO marcas_members (user_id, role, display_name) VALUES
  ('c0000000-0000-4000-8000-0000000000d1', 'admin', 'Admin'),
  ('c0000000-0000-4000-8000-0000000000d2', 'equipo', 'Team');
INSERT INTO marcas_brands (id, name, team_visible) VALUES ('ci-seen', 'Seen', TRUE), ('ci-hidden', 'Hidden', FALSE);
INSERT INTO marcas_brand_covers (brand_id, image) VALUES ('ci-seen', 'data:image/jpeg;base64,AA'), ('ci-hidden', 'data:image/jpeg;base64,AA');
INSERT INTO marcas_brand_entries (brand_id, kind, title, state, admin_only) VALUES
  ('ci-seen', 'documento', 'Logo', NULL, FALSE), ('ci-seen', 'documento', 'Agreement', NULL, TRUE),
  ('ci-seen', 'acceso', 'Store', 'listo', FALSE), ('ci-hidden', 'documento', 'Logo', NULL, FALSE);

CREATE FUNCTION pg_temp.expect(label TEXT, got BIGINT, wanted BIGINT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF got IS DISTINCT FROM wanted THEN RAISE EXCEPTION '%: got %, expected %', label, got, wanted; END IF;
END $$;
SET LOCAL ROLE authenticated;

SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000d1","role":"authenticated"}', TRUE);
SELECT pg_temp.expect('admin entries', (SELECT count(*) FROM marcas_brand_entries WHERE brand_id LIKE 'ci-%'), 4);

SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000d2","role":"authenticated"}', TRUE);
SELECT pg_temp.expect('team entries', (SELECT count(*) FROM marcas_brand_entries), 2);
SELECT pg_temp.expect('team covers', (SELECT count(*) FROM marcas_brand_covers), 1);
UPDATE marcas_brand_entries SET title = 'x';
SELECT pg_temp.expect('team changes nothing', (SELECT count(*) FROM marcas_brand_entries WHERE title = 'x'), 0);
DO $$ BEGIN
  INSERT INTO marcas_brand_entries (brand_id, kind, title) VALUES ('ci-seen', 'documento', 'y');
  RAISE EXCEPTION 'team wrote an entry';
EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;

SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000d3","role":"authenticated"}', TRUE);
SELECT pg_temp.expect('outsider reads nothing', (SELECT count(*) FROM marcas_brand_entries) + (SELECT count(*) FROM marcas_brand_covers), 0);

RESET ROLE;
DO $$ BEGIN
  IF has_table_privilege('anon', 'public.marcas_brand_entries', 'SELECT') OR has_table_privilege('anon', 'public.marcas_brand_covers', 'SELECT')
  THEN RAISE EXCEPTION 'readable without a session'; END IF;
END $$;
ROLLBACK;
