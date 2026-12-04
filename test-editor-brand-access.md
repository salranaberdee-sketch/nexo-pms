# Test Plan: Editor Brand Access

## Setup
1. Login as admin
2. Go to /team
3. Find editor user (editor@nexo.dev)
4. Set `brand_access = ['REBORN']`

## Test Case 1: Editor sees only REBORN products
1. Login as editor@nexo.dev
2. Go to /products
3. **Expected:** See only products where `brand = 'REBORN'` or `brand LIKE '%REBORN%'`
4. **Should NOT see:** Products with brand = 'medFTU', 'คลินิกหมอหมาด', 'DEBORN' (unless REBORN in name)

## Test Case 2: Editor with empty brand_access sees nothing
1. Login as admin
2. Go to /team
3. Set editor `brand_access = []` (empty array)
4. Login as editor@nexo.dev
5. Go to /products
6. **Expected:** See 0 products (empty state)

## Test Case 3: Viewer sees all products
1. Login as viewer@nexo.dev
2. Go to /products
3. **Expected:** See ALL products regardless of brand

## Test Case 4: Admin/Manager see all products
1. Login as admin@nexo.dev or manager@nexo.dev
2. Go to /products
3. **Expected:** See ALL products

## Verification Query (run as postgres admin)
```sql
-- Test as editor with brand_access = ['REBORN']
SET LOCAL role = authenticated;
SET LOCAL request.jwt.claims = '{"sub": "<editor-uuid>", "role": "authenticated"}';

SELECT product_id, name, brand 
FROM public.products;
-- Should return only REBORN products
```

## Rollback (if migration causes issues)
```sql
-- Re-add the removed policies
CREATE POLICY "View all products v2"
  ON public.products
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND approval_status = 'approved'
    )
  );

CREATE POLICY "Viewer and editor can view all products"
  ON public.products
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND role IN ('admin', 'manager', 'editor', 'viewer')
      AND approval_status = 'approved'
    )
  );

DROP POLICY IF EXISTS "Viewer see all products" ON public.products;
```
