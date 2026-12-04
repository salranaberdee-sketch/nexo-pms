-- =============================================================
-- Verification script: Check products SELECT policies after fix
-- =============================================================

-- Expected result: Exactly 3 SELECT policies
-- 1. "Admin manager see all products"
-- 2. "Editor sees own brand products" 
-- 3. "Viewer see all products"

SELECT 
  policyname,
  cmd,
  CASE 
    WHEN qual LIKE '%role = ANY (ARRAY[''admin''%manager%' THEN 'Admin/Manager'
    WHEN qual LIKE '%role = ''editor''%brand_access%' THEN 'Editor (filtered)'
    WHEN qual LIKE '%role = ''viewer''%' THEN 'Viewer'
    ELSE 'Other'
  END as policy_type,
  qual
FROM pg_policies 
WHERE schemaname = 'public' 
  AND tablename = 'products' 
  AND cmd = 'SELECT'
ORDER BY policyname;

-- Should return exactly 3 rows
-- If you see "View all products v2" or "Viewer and editor can view all products", 
-- the migration has not been applied yet.
