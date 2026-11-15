-- ==============================================================================
-- Kanon Light Phase 17: Badges V1 (Milestone Badges)
-- Migration: 0032_user_badges.sql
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

-- 3. Query index on user_id and earned_at for user badge listing
CREATE INDEX IF NOT EXISTS user_badges_user_earned_idx
  ON public.user_badges (user_id, earned_at DESC);

-- 4. Profile visibility helper function (if not exists)
CREATE OR REPLACE FUNCTION public.viewer_can_view_profile(target_user_id uuid, viewer_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = target_user_id
      AND (
        p.is_private = false
        OR p.id = viewer_user_id
        OR EXISTS (
          SELECT 1 FROM public.follows f
          WHERE f.following_id = target_user_id
            AND f.follower_id = viewer_user_id
            AND f.status = 'accepted'
        )
      )
  );
$$;

-- 5. Row Level Security (RLS)
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

-- SELECT policy: allowed if viewer is the owner OR viewer can view target profile
DROP POLICY IF EXISTS "user_badges_select_policy" ON public.user_badges;
CREATE POLICY "user_badges_select_policy" ON public.user_badges
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.viewer_can_view_profile(user_id, auth.uid())
  );

-- INSERT / UPDATE / DELETE: restricted to service_role / postgres only (no direct user write policy)
