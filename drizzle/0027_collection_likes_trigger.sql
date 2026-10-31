-- ==============================================================================
-- Kanon Light Migration 0027: Collection Likes Maintenance Trigger & Backfill
-- ==============================================================================

-- 1. Function to recompute collections.like_count from public.collection_likes
CREATE OR REPLACE FUNCTION public.handle_collection_like_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    UPDATE public.collections
    SET like_count = (
      SELECT count(*) FROM public.collection_likes WHERE collection_id = NEW.collection_id
    )
    WHERE id = NEW.collection_id;
  ELSIF (TG_OP = 'DELETE') THEN
    UPDATE public.collections
    SET like_count = (
      SELECT count(*) FROM public.collection_likes WHERE collection_id = OLD.collection_id
    )
    WHERE id = OLD.collection_id;
  END IF;
  RETURN NULL;
END;
$$;

-- 2. Idempotent trigger creation on public.collection_likes
DROP TRIGGER IF EXISTS collection_like_count_trigger ON public.collection_likes;
CREATE TRIGGER collection_like_count_trigger
  AFTER INSERT OR DELETE ON public.collection_likes
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_collection_like_count();

-- 3. One-time backfill recomputing collections.like_count for all collections
UPDATE public.collections c
SET like_count = (
  SELECT count(*) FROM public.collection_likes cl WHERE cl.collection_id = c.id
);

