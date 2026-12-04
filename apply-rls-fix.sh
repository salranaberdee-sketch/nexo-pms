#!/bin/bash
set -e

# =============================================================
# Apply RLS fix migration to Supabase hosted database
# =============================================================

PROJECT_REF="plbiokygjkohoaucdxpo"
MIGRATION_SQL='DROP POLICY IF EXISTS "View all products v2" ON public.products;
DROP POLICY IF EXISTS "Viewer and editor can view all products" ON public.products;

CREATE POLICY "Viewer see all products"
  ON public.products
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND role = '\''viewer'\''
      AND approval_status = '\''approved'\''
    )
  );'

echo "=== Applying RLS fix migration ==="
echo ""
echo "Project: $PROJECT_REF"
echo ""
echo "SQL to execute:"
echo "$MIGRATION_SQL"
echo ""
echo "This will:"
echo "  1. Remove 'View all products v2' policy"
echo "  2. Remove 'Viewer and editor can view all products' policy"
echo "  3. Create 'Viewer see all products' policy"
echo ""
read -p "Confirm? (y/N): " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Cancelled."
    exit 1
fi

# Check if psql is available
if ! command -v psql &> /dev/null; then
    echo "Error: psql not found. Install PostgreSQL client first."
    echo ""
    echo "macOS: brew install postgresql"
    echo "Ubuntu: sudo apt install postgresql-client"
    exit 1
fi

# Get connection string from user
echo ""
echo "Get database connection string from:"
echo "https://supabase.com/dashboard/project/$PROJECT_REF/settings/database"
echo ""
read -p "Enter connection string (postgres://...): " CONNECTION_STRING

if [[ -z "$CONNECTION_STRING" ]]; then
    echo "Error: Connection string is required."
    exit 1
fi

echo ""
echo "Executing migration..."
echo "$MIGRATION_SQL" | psql "$CONNECTION_STRING"

echo ""
echo "=== Verifying result ==="
psql "$CONNECTION_STRING" -c "SELECT policyname, cmd FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products' AND cmd = 'SELECT' ORDER BY policyname;"

echo ""
echo "✅ Migration applied successfully!"
echo ""
echo "Expected policies (should see exactly 3):"
echo "  1. Admin manager see all products"
echo "  2. Editor sees own brand products"
echo "  3. Viewer see all products"
