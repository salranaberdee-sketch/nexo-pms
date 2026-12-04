# How to Apply RLS Fix Migration

เนื่องจาก MCP tool auto-cancel DDL operations — ต้อง apply migration ด้วยตัวเอง

---

## วิธีที่ 1: Supabase SQL Editor (แนะนำ — ใช้เวลา 1 นาที)

### Step 1: เปิด SQL Editor
ไปที่: https://supabase.com/dashboard/project/plbiokygjkohoaucdxpo/sql/new

### Step 2: Copy SQL ด้านล่างนี้

```sql
-- Remove duplicate SELECT policies on products table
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
```

### Step 3: Paste และกด RUN
- Paste SQL ในช่อง editor
- กด **RUN** (หรือ Ctrl+Enter)
- ต้องเห็น "Success" message

### Step 4: Verify ว่า Migration สำเร็จ
รัน query นี้ใน SQL editor เดียวกัน:

```sql
SELECT policyname, cmd 
FROM pg_policies 
WHERE schemaname = 'public' 
  AND tablename = 'products' 
  AND cmd = 'SELECT' 
ORDER BY policyname;
```

**คาดหวังผลลัพธ์ (ต้องเห็น 3 rows เท่านั้น):**
```
policyname                          | cmd
------------------------------------|--------
Admin manager see all products      | SELECT
Editor sees own brand products      | SELECT
Viewer see all products             | SELECT
```

ถ้าเห็น "View all products v2" หรือ "Viewer and editor can view all products" → migration ยังไม่ผ่าน

---

## วิธีที่ 2: psql Command Line

```bash
# 1. Get connection string from:
# https://supabase.com/dashboard/project/plbiokygjkohoaucdxpo/settings/database

# 2. Run migration
psql "postgres://postgres.[PROJECT-REF]:[PASSWORD]@[HOST]:5432/postgres" << 'EOF'
DROP POLICY IF EXISTS "View all products v2" ON public.products;
DROP POLICY IF EXISTS "Viewer and editor can view all products" ON public.products;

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
EOF
```

---

## วิธีที่ 3: ใช้ Script ที่มีอยู่

```bash
cd /Users/luckybear/productid/nexo
./apply-rls-fix.sh
```

---

## หลัง Apply แล้ว

### Test Editor Brand Access
1. Login as admin → ไป /team
2. Set editor user `brand_access = ['REBORN']`
3. Login as editor → ไป /products
4. **ต้องเห็นแค่ REBORN products เท่านั้น**

### Test Viewer Access
1. Login as viewer → ไป /products
2. **ต้องเห็นทุก products**

---

## Rollback (ถ้ามีปัญหา)

```sql
-- Re-add removed policies
CREATE POLICY "View all products v2"
  ON public.products FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND approval_status = 'approved'));

CREATE POLICY "Viewer and editor can view all products"
  ON public.products FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role IN ('admin', 'manager', 'editor', 'viewer') AND approval_status = 'approved'));

-- Remove new policy
DROP POLICY IF EXISTS "Viewer see all products" ON public.products;
```

---

## Files Reference
- Migration: `supabase/migrations/20261204_fix_duplicate_products_select_policies.sql`
- Verification: `verify-rls-fix.sql`
- Test plan: `test-editor-brand-access.md`
