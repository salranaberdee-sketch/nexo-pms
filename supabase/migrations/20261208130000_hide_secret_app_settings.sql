-- ============================================================
-- Secret app_settings rows are admin-only (2026-12-08)
--
-- Before: "All authenticated users can view settings" let every approved user
-- (viewer, editor, manager) read every row, including resend_api_key.
-- Now: approved users read every row EXCEPT secret keys; approved admins read all.
-- Write policies were already admin-only and are unchanged.
--
-- To add another secret key, add it to public.is_secret_app_setting().
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_secret_app_setting(p_key text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT p_key = ANY (ARRAY['resend_api_key'])
$$;

DROP POLICY IF EXISTS "All authenticated users can view settings" ON public.app_settings;

CREATE POLICY "Approved users view non-secret settings"
  ON public.app_settings
  FOR SELECT TO authenticated
  USING (
    NOT public.is_secret_app_setting(key)
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND approval_status = 'approved'
    )
  );

CREATE POLICY "Admin views secret settings"
  ON public.app_settings
  FOR SELECT TO authenticated
  USING (
    public.is_secret_app_setting(key)
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'admin' AND approval_status = 'approved'
    )
  );
