-- ==============================================================================
-- Kanon Light Migration 0030 (Draft): Taste Circle Pair Cache & Ratings Index
-- ==============================================================================

-- 1. Profiles Table Extension for Taste Circle
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS taste_circle_opt_out boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS taste_ratings_changed_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS taste_computed_at timestamptz NULL;

-- 2. Ratings Invalidation Trigger & Function
CREATE OR REPLACE FUNCTION public.handle_taste_ratings_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  IF (TG_OP = 'DELETE') THEN
    v_user_id := OLD.user_id;
  ELSE
    v_user_id := NEW.user_id;
  END IF;

  -- Updates profile timestamp. If profile was cascade-deleted, updates 0 rows safely.
  UPDATE public.profiles
  SET taste_ratings_changed_at = now()
  WHERE id = v_user_id;

  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_taste_ratings_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS taste_ratings_change_trigger ON public.ratings;
CREATE TRIGGER taste_ratings_change_trigger
  AFTER INSERT OR UPDATE OF verdict OR DELETE ON public.ratings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_taste_ratings_change();

-- 3. Composite Covering Index for Ratings Join
CREATE INDEX IF NOT EXISTS ratings_title_user_verdict_idx
  ON public.ratings (title_id, user_id)
  INCLUDE (verdict);

-- 4. Taste Pair Cache Table
CREATE TABLE IF NOT EXISTS public.taste_pair_cache (
  user_a uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_b uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  shared_count integer NOT NULL DEFAULT 0,
  points integer NOT NULL DEFAULT 0,
  shared_anime integer NOT NULL DEFAULT 0,
  points_anime integer NOT NULL DEFAULT 0,
  shared_manga integer NOT NULL DEFAULT 0,
  points_manga integer NOT NULL DEFAULT 0,
  shared_manhwa integer NOT NULL DEFAULT 0,
  points_manhwa integer NOT NULL DEFAULT 0,
  shared_novel integer NOT NULL DEFAULT 0,
  points_novel integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT taste_pair_cache_user_order_check CHECK (user_a < user_b),
  CONSTRAINT taste_pair_cache_pkey PRIMARY KEY (user_a, user_b)
);

CREATE INDEX IF NOT EXISTS taste_pair_cache_user_b_idx
  ON public.taste_pair_cache (user_b);

-- 5. Row Level Security & Client Role Revocation
-- Direct server connections (Drizzle ORM) bypass RLS.
-- Anon and authenticated client roles have zero direct read or write access.
ALTER TABLE public.taste_pair_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.taste_pair_cache FROM PUBLIC, anon, authenticated;
