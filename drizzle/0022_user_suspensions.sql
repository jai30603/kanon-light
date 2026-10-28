-- ==============================================================================
-- Kanon Light Migration 0022: User Suspensions Audit & History Schema
-- ==============================================================================
--
-- DRAFT ONLY: DO NOT RUN AUTOMATICALLY VIA CI OR DRIZZLE-KIT.
-- Apply manually in the Supabase SQL Editor if applying to the database.
--
-- Contents:
-- 1. Create public.user_suspensions table with active unique index and history index
-- 2. Enable RLS on public.user_suspensions (zero client policies; server-only mutations)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.user_suspensions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL,
  suspended_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  suspended_at timestamp with time zone NOT NULL DEFAULT now(),
  lifted_at timestamp with time zone NULL,
  lifted_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  CONSTRAINT user_suspensions_reason_length_check CHECK (char_length(reason) >= 5 AND char_length(reason) <= 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS user_suspensions_active_unique_idx
  ON public.user_suspensions (user_id)
  WHERE lifted_at IS NULL;

CREATE INDEX IF NOT EXISTS user_suspensions_user_idx
  ON public.user_suspensions (user_id, suspended_at DESC);

ALTER TABLE public.user_suspensions ENABLE ROW LEVEL SECURITY;
