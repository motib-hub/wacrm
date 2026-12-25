-- ============================================================
-- 074_motib_funnel.sql — fork-only (Motib): the funnel
--
-- One list of everything pending, whatever its origin, plus the
-- "signals" that say whether something that should keep happening still
-- does.
--
--   marcas_items    one pending thing, always with an owner. Reaches the
--                   list by itself (ingest API, from the agency's notes),
--                   by hand (capture box) or from the weekly sweep.
--   marcas_signals  a front with an expected rhythm ("a post every 4
--                   days"), a robot's heartbeat, or a queue that must
--                   stay loaded ahead. Late = nobody has to remember.
--
-- Visibility: admin sees everything. `equipo` sees only what is assigned
-- to the team on brands it can see, plus what it captured itself: notes
-- hold money and client conversations. Signals are admin-only.
--
-- 064 grants new tables to `authenticated` by default, hence the
-- explicit REVOKEs. No data here: this repo is public.
-- Idempotent.
-- ============================================================

CREATE TABLE IF NOT EXISTS marcas_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- NULL = not about one brand.
  brand_id TEXT REFERENCES marcas_brands(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  detail TEXT CHECK (detail IS NULL OR length(detail) <= 4000),
  owner TEXT NOT NULL DEFAULT 'admin' CHECK (owner IN ('admin', 'claude', 'equipo', 'cliente')),
  status TEXT NOT NULL DEFAULT 'abierto' CHECK (status IN ('abierto', 'agendado', 'hecho', 'descartado')),
  -- Deadline, or the day a scheduled item comes back.
  due_date DATE,
  priority SMALLINT NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
  source TEXT NOT NULL DEFAULT 'captura' CHECK (source IN ('historial', 'captura', 'barrido', 'whatsapp', 'sistema')),
  -- Synced lists: which list it came from and its key inside it.
  scope TEXT,
  ref TEXT,
  created_by UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Last time a person decided something about it (not a text sync).
  moved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  CHECK ((scope IS NULL) = (ref IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS marcas_items_scope_ref ON marcas_items (scope, ref) WHERE scope IS NOT NULL;
CREATE INDEX IF NOT EXISTS marcas_items_status ON marcas_items (status, owner);

CREATE TABLE IF NOT EXISTS marcas_signals (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label TEXT NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 120),
  kind TEXT NOT NULL CHECK (kind IN ('ritmo', 'robot', 'cola')),
  brand_id TEXT REFERENCES marcas_brands(id) ON DELETE CASCADE,
  -- ritmo/robot: longest gap allowed. cola: days it must stay ahead.
  every_days NUMERIC(6, 2) NOT NULL CHECK (every_days > 0),
  last_at TIMESTAMPTZ,
  covers_until DATE,
  -- Read from data the hub already has instead of waiting for a report.
  auto TEXT CHECK (auto IN ('ig_feed', 'ig_story', 'ig_sync')),
  note TEXT CHECK (note IS NULL OR length(note) <= 500),
  -- Set by whoever reports: something is wrong even if it ran on time.
  alert TEXT CHECK (alert IS NULL OR length(alert) <= 500),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One row per day the morning mail went out, so several scheduled tries
-- send it once.
CREATE TABLE IF NOT EXISTS marcas_briefs (
  day DATE PRIMARY KEY,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The key the agency's scripts use; only its SHA-256 is kept.
ALTER TABLE marcas_integrations DROP CONSTRAINT IF EXISTS marcas_integrations_id_check;
ALTER TABLE marcas_integrations ADD CONSTRAINT marcas_integrations_id_check
  CHECK (id IN ('google', 'meta', 'hub'));

CREATE OR REPLACE FUNCTION public.marcas_items_touch()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := NOW();
  IF TG_OP = 'UPDATE' AND (NEW.status, NEW.owner, NEW.due_date, NEW.priority)
      IS DISTINCT FROM (OLD.status, OLD.owner, OLD.due_date, OLD.priority) THEN
    NEW.moved_at := NOW();
  END IF;
  IF NEW.status IN ('hecho', 'descartado') THEN
    NEW.closed_at := COALESCE(NEW.closed_at, NOW());
  ELSE
    NEW.closed_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.marcas_items_touch() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS marcas_items_touch ON marcas_items;
CREATE TRIGGER marcas_items_touch
  BEFORE INSERT OR UPDATE ON marcas_items
  FOR EACH ROW EXECUTE FUNCTION public.marcas_items_touch();

-- Signals with their last sign of life, stored or read from Instagram.
CREATE OR REPLACE FUNCTION public.marcas_signal_status()
RETURNS TABLE (
  id TEXT, label TEXT, kind TEXT, brand_id TEXT, every_days NUMERIC,
  last_at TIMESTAMPTZ, covers_until DATE, auto TEXT, note TEXT, alert TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT s.id, s.label, s.kind, s.brand_id, s.every_days,
    CASE s.auto
      WHEN 'ig_feed' THEN GREATEST(s.last_at,
        (SELECT max(m.taken_at) FROM marcas_ig_media m WHERE m.brand_id = s.brand_id AND m.kind = 'feed'))
      WHEN 'ig_story' THEN GREATEST(s.last_at,
        (SELECT max(m.taken_at) FROM marcas_ig_media m WHERE m.brand_id = s.brand_id AND m.kind = 'story'))
      WHEN 'ig_sync' THEN GREATEST(s.last_at, (SELECT max(l.at) FROM marcas_ig_sync_log l))
      ELSE s.last_at
    END,
    s.covers_until, s.auto, s.note, s.alert
  FROM marcas_signals s
  WHERE s.active
  ORDER BY s.sort_order, s.label
$$;
REVOKE ALL ON FUNCTION public.marcas_signal_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.marcas_signal_status() TO authenticated, service_role;

ALTER TABLE marcas_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE marcas_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE marcas_briefs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON marcas_items, marcas_signals, marcas_briefs FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON marcas_items, marcas_signals TO authenticated;
GRANT ALL ON marcas_items, marcas_signals, marcas_briefs TO service_role;

DROP POLICY IF EXISTS marcas_items_admin ON marcas_items;
CREATE POLICY marcas_items_admin ON marcas_items
  FOR ALL TO authenticated
  USING (public.marcas_role() = 'admin')
  WITH CHECK (public.marcas_role() = 'admin');

DROP POLICY IF EXISTS marcas_items_team_select ON marcas_items;
CREATE POLICY marcas_items_team_select ON marcas_items
  FOR SELECT TO authenticated
  USING (
    public.marcas_role() = 'equipo'
    AND (created_by = auth.uid()
      OR (owner = 'equipo' AND (brand_id IS NULL OR public.marcas_can_see_brand(brand_id))))
  );

DROP POLICY IF EXISTS marcas_items_team_update ON marcas_items;
CREATE POLICY marcas_items_team_update ON marcas_items
  FOR UPDATE TO authenticated
  USING (
    public.marcas_role() = 'equipo' AND owner = 'equipo'
    AND (brand_id IS NULL OR public.marcas_can_see_brand(brand_id))
  )
  WITH CHECK (
    public.marcas_role() = 'equipo' AND owner = 'equipo'
    AND (brand_id IS NULL OR public.marcas_can_see_brand(brand_id))
  );

-- The team can hand something to anyone, always in its own name.
DROP POLICY IF EXISTS marcas_items_team_insert ON marcas_items;
CREATE POLICY marcas_items_team_insert ON marcas_items
  FOR INSERT TO authenticated
  WITH CHECK (
    public.marcas_role() = 'equipo' AND created_by = auth.uid()
    AND source = 'captura' AND scope IS NULL
    AND (brand_id IS NULL OR public.marcas_can_see_brand(brand_id))
  );

DROP POLICY IF EXISTS marcas_signals_admin ON marcas_signals;
CREATE POLICY marcas_signals_admin ON marcas_signals
  FOR ALL TO authenticated
  USING (public.marcas_role() = 'admin')
  WITH CHECK (public.marcas_role() = 'admin');
