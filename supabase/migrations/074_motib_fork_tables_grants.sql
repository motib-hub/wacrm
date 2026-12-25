-- ============================================================
-- 074_motib_fork_tables_grants.sql — fork-only (Motib)
--
-- Upstream 064 grants the API role every table in `public`, and 074
-- narrows its own secret-bearing tables back down column by column.
-- Neither knows the fork's tables and columns, so this file:
--
--   1. takes marcas_integrations (encrypted Google / Meta keys) and the
--      Instagram copy back to what 059_motib granted;
--   2. lets the WhatsApp settings page read the fork's non-secret
--      columns, which 074's list leaves out;
--   3. hides the secrets of meta_page_config the way 074 hides those of
--      whatsapp_config.
--
-- Idempotent.
-- ============================================================

REVOKE ALL ON TABLE public.marcas_integrations FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.marcas_ig_media, public.marcas_ig_sync_log FROM anon, authenticated;

GRANT SELECT (
  coexistence, contacts_sync_requested_at, history_sync_requested_at,
  history_synced_at, last_sync_error, app_id
) ON TABLE public.whatsapp_config TO authenticated;

REVOKE SELECT ON TABLE public.meta_page_config FROM anon, authenticated;
GRANT SELECT (
  id, account_id, user_id, page_id, ig_user_id, page_name, app_id, status,
  connected_at, created_at, updated_at
) ON TABLE public.meta_page_config TO authenticated;
