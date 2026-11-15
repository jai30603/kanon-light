-- ==============================================================================
-- Kanon Light Phase 17: Badges V1 (Milestone Badges)
-- Migration: 0032_user_badges.sql
-- Server-only table: visibility is enforced strictly in the application layer.
-- No public/anon policies, functions, or grants.
-- ==============================================================================

-- 1. Create user_badges table
CREATE TABLE IF NOT EXISTS public.user_badges (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_key text NOT NULL,
  earned_at timestamptz NOT NULL,
  awarded_at timestamptz NOT NULL DEFAULT now(),
  rule_version smallint NOT NULL DEFAULT 1,
  featured_position smallint NULL CHECK (featured_position BETWEEN 1 AND 3),
  PRIMARY KEY (user_id, badge_key)
);

-- 2. Partial unique index ensuring at most one badge per featured position (1..3) per user
CREATE UNIQUE INDEX IF NOT EXISTS user_badges_featured_idx
  ON public.user_badges (user_id, featured_position)
  WHERE featured_position IS NOT NULL;

-- 3. Query index on user_id and earned_at descending for user badge listing
CREATE INDEX IF NOT EXISTS user_badges_user_earned_idx
  ON public.user_badges (user_id, earned_at DESC);

-- 4. Enable Row Level Security (server-only access, no policies defined)
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
