-- ============================================================
-- 074_motib_agenda.sql — fork-only (Motib): dates nobody should have to
-- remember
--
-- Only what the hub cannot work out by itself is stored here: a domain
-- that expires, a tax to pay, a client's launch. Plans that end, months
-- to collect, queues that run out and pending items with a date are
-- derived when the agenda is read (src/lib/marcas/agenda), so they can
-- never disagree with the module they come from.
--
-- Admin only. No data here: this repo is public. Idempotent.
-- ============================================================

CREATE TABLE IF NOT EXISTS marcas_dates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- NULL = not about one brand.
  brand_id TEXT REFERENCES marcas_brands(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  detail TEXT CHECK (detail IS NULL OR length(detail) <= 1000),
  kind TEXT NOT NULL DEFAULT 'cliente' CHECK (kind IN ('plata', 'cliente', 'tecnico', 'contenido')),
  due_on DATE NOT NULL,
  -- How many days before it starts showing up on its own.
  notice_days SMALLINT NOT NULL DEFAULT 15 CHECK (notice_days BETWEEN 0 AND 365),
  -- Done on a repeating date moves it to the next one.
  repeats TEXT NOT NULL DEFAULT 'no' CHECK (repeats IN ('no', 'mensual', 'anual')),
  done_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS marcas_dates_open ON marcas_dates (due_on) WHERE done_at IS NULL;

ALTER TABLE marcas_dates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON marcas_dates FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON marcas_dates TO authenticated;
GRANT ALL ON marcas_dates TO service_role;

DROP POLICY IF EXISTS marcas_dates_admin ON marcas_dates;
CREATE POLICY marcas_dates_admin ON marcas_dates
  FOR ALL TO authenticated
  USING (public.marcas_role() = 'admin')
  WITH CHECK (public.marcas_role() = 'admin');
