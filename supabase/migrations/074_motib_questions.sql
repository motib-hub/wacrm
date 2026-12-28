-- ============================================================
-- 074_motib_questions.sql — fork-only (Motib): what was answered to the
-- questions the hub asks
--
-- The questions themselves are derived each time from plans, payments,
-- invoices and pending items (src/lib/marcas/questions), and most answers
-- fix the data they came from. Only what leaves no other trace is kept
-- here: "not yet", "ask me later", "that month has no invoice".
--
-- Admin only: a key names a client and what it owes. Idempotent.
-- ============================================================

CREATE TABLE IF NOT EXISTS marcas_answers (
  -- What was asked, e.g. "factura:acme:2026-07".
  key TEXT PRIMARY KEY CHECK (length(key) BETWEEN 3 AND 200),
  answer TEXT NOT NULL CHECK (length(answer) BETWEEN 1 AND 40),
  -- The day it may be asked again; NULL = settled, never again.
  ask_again_on DATE,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE marcas_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON marcas_answers FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON marcas_answers TO authenticated;
GRANT ALL ON marcas_answers TO service_role;

DROP POLICY IF EXISTS marcas_answers_admin ON marcas_answers;
CREATE POLICY marcas_answers_admin ON marcas_answers
  FOR ALL TO authenticated
  USING (public.marcas_role() = 'admin')
  WITH CHECK (public.marcas_role() = 'admin');
