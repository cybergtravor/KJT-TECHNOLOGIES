-- =====================================================================
-- KJT TECHNOLOGIES — SECURITY FIXES (run AFTER migration_cms_v2.sql)
-- =====================================================================
-- Safe to run more than once. Changes permissions only; touches no data.
--
-- Supabase grants EXECUTE on new public functions to the anon and
-- authenticated roles directly, so "REVOKE ... FROM PUBLIC" alone does not
-- stop visitors from calling them through /rest/v1/rpc/*. This file:
--   1. removes visitor (anon) access to the CMS helper functions;
--   2. removes direct RPC access to trigger-only functions;
--   3. pins search_path on the two trigger functions that lacked it.
-- No public-facing policy uses these functions, so the public website is
-- unaffected. Signed-in CMS users keep is_admin(), is_manager() and
-- media_usage(), which their Row Level Security policies rely on.
-- =====================================================================

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_manager() FROM anon;
REVOKE EXECUTE ON FUNCTION public.media_usage(TEXT, TEXT) FROM anon;

-- Trigger functions: only ever run by their triggers, never via the API.
REVOKE EXECUTE ON FUNCTION public.cms_log_activity() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.media_files_prevent_delete_in_use() FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.cms_touch_updated_at() SET search_path = public;
ALTER FUNCTION public.projects_before_write() SET search_path = public;
