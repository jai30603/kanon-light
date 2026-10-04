-- ==============================================================================
-- Kanon Light Migration 0013: Phase 14 — Admin Dashboard & Role System
-- ==============================================================================

-- 1. ALTER PROFILES TABLE (ROLE & SUSPENSION STATUS)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false;

-- Add check constraint for role if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_role_check'
  ) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('user', 'admin'));
  END IF;
END $$;

-- 2. ALTER TITLES TABLE (ADMIN EDIT LOCK)
ALTER TABLE public.titles
  ADD COLUMN IF NOT EXISTS is_admin_locked boolean NOT NULL DEFAULT false;

-- 3. REPORTS TABLE
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL,
  target_id uuid NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  resolved_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamp with time zone NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),

  -- Constraints
  CONSTRAINT reports_target_type_check CHECK (target_type IN ('user', 'review', 'post', 'collection', 'message', 'news_item')),
  CONSTRAINT reports_status_check CHECK (status IN ('pending', 'resolved', 'dismissed')),
  CONSTRAINT reports_reason_length_check CHECK (char_length(reason) >= 1 AND char_length(reason) <= 500)
);

-- 4. REPORTS INDEXES
CREATE INDEX IF NOT EXISTS reports_status_created_at_idx
  ON public.reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS reports_reporter_id_idx
  ON public.reports (reporter_id);

CREATE INDEX IF NOT EXISTS reports_target_idx
  ON public.reports (target_type, target_id);

-- 5. ROW LEVEL SECURITY (RLS) FOR REPORTS
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- INSERT: Authenticated users can submit reports for themselves
DROP POLICY IF EXISTS "Authenticated users can submit reports" ON public.reports;
CREATE POLICY "Authenticated users can submit reports"
ON public.reports FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = reporter_id
);

-- SELECT: Reporters can view their own reports; admins can view all reports
DROP POLICY IF EXISTS "Reporters can view own reports, admins view all" ON public.reports;
CREATE POLICY "Reporters can view own reports, admins view all"
ON public.reports FOR SELECT
TO authenticated
USING (
  reporter_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- UPDATE: Admins can update reports (resolve or dismiss)
DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;
CREATE POLICY "Admins can update reports"
ON public.reports FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);

-- ==============================================================================
-- BOOTSTRAP ADMIN (MANUAL ONE-TIME EXECUTION ONLY)
-- ------------------------------------------------------------------------------
-- Since no admin role exists initially, replace 'your-email@example.com' with
-- your actual account email address, then execute this snippet manually in the
-- Supabase SQL Editor to grant yourself administrator privileges:
--
-- UPDATE public.profiles
-- SET role = 'admin'
-- WHERE id = (
--   SELECT id FROM auth.users WHERE lower(email) = lower('your-email@example.com')
-- );
-- ==============================================================================
