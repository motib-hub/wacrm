-- ============================================================
-- 074_motib_brand_file.sql — fork-only (Motib): each brand's file
--
-- `own` tells the agency's own brand from its clients. Covers and the
-- list of documents and accesses live in the database because this repo
-- is public. Never a password: `detail` says who holds an access and
-- since when, nothing else.
--
-- The team reads its brands' file except what is marked admin only (an
-- agreement, anything with a price). Only admins write. Idempotent.
-- ============================================================

ALTER TABLE marcas_brands ADD COLUMN IF NOT EXISTS own BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS marcas_brand_covers (
  brand_id TEXT PRIMARY KEY REFERENCES marcas_brands(id) ON DELETE CASCADE,
  -- A small 16:9 JPEG as a data URI (they are blurred photos: ~20 KB each).
  image TEXT NOT NULL CHECK (image LIKE 'data:image/jpeg;base64,%' AND length(image) <= 150000)
);

CREATE TABLE IF NOT EXISTS marcas_brand_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id TEXT NOT NULL REFERENCES marcas_brands(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('documento', 'acceso')),
  title TEXT NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 160),
  detail TEXT CHECK (detail IS NULL OR length(detail) <= 400),
  url TEXT CHECK (url IS NULL OR url LIKE 'https://%'),
  -- Accesses only; NULL on documents.
  state TEXT CHECK (state IN ('listo', 'falta', 'sin_verificar')),
  -- When somebody last saw it was so.
  checked_on DATE,
  admin_only BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  UNIQUE (brand_id, kind, title),
  CHECK ((kind = 'acceso') = (state IS NOT NULL))
);

ALTER TABLE marcas_brand_covers ENABLE ROW LEVEL SECURITY;
ALTER TABLE marcas_brand_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON marcas_brand_covers, marcas_brand_entries FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON marcas_brand_covers, marcas_brand_entries TO authenticated;
GRANT ALL ON marcas_brand_covers, marcas_brand_entries TO service_role;

DROP POLICY IF EXISTS marcas_brand_covers_read ON marcas_brand_covers;
CREATE POLICY marcas_brand_covers_read ON marcas_brand_covers
  FOR SELECT TO authenticated USING (public.marcas_can_see_brand(brand_id));
DROP POLICY IF EXISTS marcas_brand_covers_admin ON marcas_brand_covers;
CREATE POLICY marcas_brand_covers_admin ON marcas_brand_covers
  FOR ALL TO authenticated USING (public.marcas_role() = 'admin') WITH CHECK (public.marcas_role() = 'admin');

DROP POLICY IF EXISTS marcas_brand_entries_read ON marcas_brand_entries;
CREATE POLICY marcas_brand_entries_read ON marcas_brand_entries
  FOR SELECT TO authenticated USING (NOT admin_only AND public.marcas_can_see_brand(brand_id));
DROP POLICY IF EXISTS marcas_brand_entries_admin ON marcas_brand_entries;
CREATE POLICY marcas_brand_entries_admin ON marcas_brand_entries
  FOR ALL TO authenticated USING (public.marcas_role() = 'admin') WITH CHECK (public.marcas_role() = 'admin');
