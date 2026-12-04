-- =============================================================
-- Create missing tables (content_assignment_log, categories, content_assets)
-- These tables exist in production but were missing from local migrations
-- =============================================================

-- ============================================
-- 1. content_assignment_log
-- ============================================
CREATE TABLE IF NOT EXISTS public.content_assignment_log (
  id                BIGSERIAL PRIMARY KEY,
  content_id        BIGINT NOT NULL REFERENCES public.contents(id) ON DELETE CASCADE,
  role              TEXT NOT NULL CHECK (role IN ('assigned_to', 'producer', 'approver')),
  assigned_to_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_to_name  TEXT,
  assigned_by_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_by_name  TEXT,
  assigned_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  note              TEXT
);

-- Index for queries filtering by content_id
CREATE INDEX IF NOT EXISTS idx_content_assignment_log_content_id 
  ON public.content_assignment_log(content_id);

-- Index for queries filtering by assigned_to_id
CREATE INDEX IF NOT EXISTS idx_content_assignment_log_assigned_to_id 
  ON public.content_assignment_log(assigned_to_id);

-- Index for queries ordering by assigned_at
CREATE INDEX IF NOT EXISTS idx_content_assignment_log_assigned_at 
  ON public.content_assignment_log(assigned_at DESC);

-- RLS: Enable row level security
ALTER TABLE public.content_assignment_log ENABLE ROW LEVEL SECURITY;

-- Policy: All approved users can read assignment logs
CREATE POLICY "View assignment logs"
  ON public.content_assignment_log
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND approval_status = 'approved'
    )
  );

-- Policy: Admin and Manager can insert assignment logs
CREATE POLICY "Manage assignment logs"
  ON public.content_assignment_log
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND role IN ('admin', 'manager')
      AND approval_status = 'approved'
    )
  );

-- ============================================
-- 2. categories
-- ============================================
CREATE TABLE IF NOT EXISTS public.categories (
  id          BIGSERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_categories_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_categories_updated_at();

-- RLS: Enable row level security
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Policy: All approved users can read categories
CREATE POLICY "View categories"
  ON public.categories
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND approval_status = 'approved'
    )
  );

-- Policy: Admin and Manager can manage categories
CREATE POLICY "Manage categories"
  ON public.categories
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND role IN ('admin', 'manager')
      AND approval_status = 'approved'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND role IN ('admin', 'manager')
      AND approval_status = 'approved'
    )
  );

-- ============================================
-- 3. content_assets
-- ============================================
CREATE TABLE IF NOT EXISTS public.content_assets (
  id           BIGSERIAL PRIMARY KEY,
  content_id   BIGINT NOT NULL REFERENCES public.contents(id) ON DELETE CASCADE,
  asset_type   TEXT NOT NULL DEFAULT 'url' 
               CHECK (asset_type IN ('image', 'video', 'url', 'file')),
  label        TEXT,
  url          TEXT NOT NULL,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  uploaded_by  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  storage_path TEXT,
  file_size    BIGINT,
  mime_type    TEXT,
  category     TEXT NOT NULL DEFAULT 'deliverable'
               CHECK (category IN ('work_order', 'deliverable'))
);

-- Index for queries filtering by content_id
CREATE INDEX IF NOT EXISTS idx_content_assets_content_id 
  ON public.content_assets(content_id);

-- Index for queries ordering by sort_order
CREATE INDEX IF NOT EXISTS idx_content_assets_sort_order 
  ON public.content_assets(content_id, sort_order);

-- RLS: Enable row level security
ALTER TABLE public.content_assets ENABLE ROW LEVEL SECURITY;

-- Policy: All approved users can read content assets
CREATE POLICY "View content assets"
  ON public.content_assets
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND approval_status = 'approved'
    )
  );

-- Policy: Admin, Manager, Editor can manage content assets
CREATE POLICY "Manage content assets"
  ON public.content_assets
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND role IN ('admin', 'manager', 'editor')
      AND approval_status = 'approved'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
      AND role IN ('admin', 'manager', 'editor')
      AND approval_status = 'approved'
    )
  );

-- ============================================
-- Revoke direct function execution
-- ============================================
REVOKE EXECUTE ON FUNCTION public.set_categories_updated_at() FROM anon, authenticated;
