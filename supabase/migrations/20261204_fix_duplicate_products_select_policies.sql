-- =============================================================
-- Fix duplicate SELECT policies on products table
-- Issue: Multiple policies override "Editor sees own brand products"
-- =============================================================

-- Problem:
-- 1. "View all products v2" — allows ALL approved users to see ALL products
-- 2. "Viewer and editor can view all products" — allows viewer/editor/admin/manager to see ALL products
-- Both override "Editor sees own brand products" due to RLS PERMISSIVE OR logic

-- Solution: Remove conflicting policies and create role-specific policies
-- Result:
--   - Admin/Manager: see all products
--   - Editor: see only products where brand IN brand_access[]
--   - Viewer: see all products (read-only)

DROP POLICY IF EXISTS "View all products v2" ON public.products;
DROP POLICY IF EXISTS "Viewer and editor can view all products" ON public.products;

-- Create viewer-specific policy
CREATE POLICY "Viewer see all products"
  ON public.products
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND role = 'viewer'
      AND approval_status = 'approved'
    )
  );

-- Verify: After this migration, products table should have exactly 3 SELECT policies:
-- 1. "Admin manager see all products" — admin/manager see all
-- 2. "Editor sees own brand products" — editor filtered by brand_access
-- 3. "Viewer see all products" — viewer see all
