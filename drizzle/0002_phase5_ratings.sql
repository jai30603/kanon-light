-- ==============================================================================
-- Kanon Light Phase 5: Ratings, Library Tracking, Reviews & Verdict Summaries
-- ==============================================================================

-- 1. Ratings Table
CREATE TABLE IF NOT EXISTS public.ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  verdict smallint NOT NULL CHECK (verdict IN (1, 2, 3, 4)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ratings_user_title_unique_idx UNIQUE (user_id, title_id)
);

CREATE INDEX IF NOT EXISTS ratings_user_id_idx ON public.ratings (user_id);
CREATE INDEX IF NOT EXISTS ratings_title_id_idx ON public.ratings (title_id);

-- Automatic updated_at trigger for ratings
DROP TRIGGER IF EXISTS ratings_updated_at_trigger ON public.ratings;
CREATE TRIGGER ratings_updated_at_trigger
  BEFORE UPDATE ON public.ratings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 2. Library Entries Table
CREATE TABLE IF NOT EXISTS public.library_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('watching', 'completed', 'plan_to', 'on_hold', 'dropped')),
  progress integer CHECK (progress IS NULL OR progress >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT library_entries_user_title_unique_idx UNIQUE (user_id, title_id)
);

CREATE INDEX IF NOT EXISTS library_entries_user_id_idx ON public.library_entries (user_id);
CREATE INDEX IF NOT EXISTS library_entries_title_id_idx ON public.library_entries (title_id);
CREATE INDEX IF NOT EXISTS library_entries_status_idx ON public.library_entries (status);

-- Automatic updated_at trigger for library_entries
DROP TRIGGER IF EXISTS library_entries_updated_at_trigger ON public.library_entries;
CREATE TRIGGER library_entries_updated_at_trigger
  BEFORE UPDATE ON public.library_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 3. Reviews Table
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  verdict smallint NOT NULL CHECK (verdict IN (1, 2, 3, 4)),
  body text NOT NULL CHECK (char_length(body) >= 1 AND char_length(body) <= 2000),
  contains_spoilers boolean NOT NULL DEFAULT false,
  like_count integer NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reviews_user_title_unique_idx UNIQUE (user_id, title_id)
);

CREATE INDEX IF NOT EXISTS reviews_title_created_idx ON public.reviews (title_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reviews_title_likes_idx ON public.reviews (title_id, like_count DESC);
CREATE INDEX IF NOT EXISTS reviews_user_id_idx ON public.reviews (user_id);

-- Automatic updated_at trigger for reviews
DROP TRIGGER IF EXISTS reviews_updated_at_trigger ON public.reviews;
CREATE TRIGGER reviews_updated_at_trigger
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4. Review Likes Table
CREATE TABLE IF NOT EXISTS public.review_likes (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, review_id)
);

CREATE INDEX IF NOT EXISTS review_likes_review_id_idx ON public.review_likes (review_id);

-- 5. Trigger for Maintaining Review Like Counts
CREATE OR REPLACE FUNCTION public.handle_review_like_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    UPDATE public.reviews
    SET like_count = like_count + 1
    WHERE id = NEW.review_id;
  ELSIF (TG_OP = 'DELETE') THEN
    UPDATE public.reviews
    SET like_count = GREATEST(0, like_count - 1)
    WHERE id = OLD.review_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS review_likes_count_trigger ON public.review_likes;
CREATE TRIGGER review_likes_count_trigger
  AFTER INSERT OR DELETE ON public.review_likes
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_review_like_count();

-- 6. Titles Verdict Summary Table (Trigger-Maintained Denormalized Aggregation)
CREATE TABLE IF NOT EXISTS public.titles_verdict_summary (
  title_id uuid PRIMARY KEY REFERENCES public.titles(id) ON DELETE CASCADE,
  v1_count integer NOT NULL DEFAULT 0,
  v2_count integer NOT NULL DEFAULT 0,
  v3_count integer NOT NULL DEFAULT 0,
  v4_count integer NOT NULL DEFAULT 0,
  total_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Trigger for Maintaining Verdict Summary Aggregations
CREATE OR REPLACE FUNCTION public.handle_verdict_summary_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t_id uuid;
  v_old smallint;
  v_new smallint;
BEGIN
  IF (TG_OP = 'INSERT') THEN
    t_id := NEW.title_id;
    v_new := NEW.verdict;
    
    INSERT INTO public.titles_verdict_summary (
      title_id, v1_count, v2_count, v3_count, v4_count, total_count, updated_at
    )
    VALUES (
      t_id,
      CASE WHEN v_new = 1 THEN 1 ELSE 0 END,
      CASE WHEN v_new = 2 THEN 1 ELSE 0 END,
      CASE WHEN v_new = 3 THEN 1 ELSE 0 END,
      CASE WHEN v_new = 4 THEN 1 ELSE 0 END,
      1,
      now()
    )
    ON CONFLICT (title_id) DO UPDATE SET
      v1_count = public.titles_verdict_summary.v1_count + (CASE WHEN v_new = 1 THEN 1 ELSE 0 END),
      v2_count = public.titles_verdict_summary.v2_count + (CASE WHEN v_new = 2 THEN 1 ELSE 0 END),
      v3_count = public.titles_verdict_summary.v3_count + (CASE WHEN v_new = 3 THEN 1 ELSE 0 END),
      v4_count = public.titles_verdict_summary.v4_count + (CASE WHEN v_new = 4 THEN 1 ELSE 0 END),
      total_count = public.titles_verdict_summary.total_count + 1,
      updated_at = now();

  ELSIF (TG_OP = 'UPDATE') THEN
    t_id := NEW.title_id;
    v_old := OLD.verdict;
    v_new := NEW.verdict;

    IF (v_old != v_new) THEN
      INSERT INTO public.titles_verdict_summary (
        title_id, v1_count, v2_count, v3_count, v4_count, total_count, updated_at
      )
      VALUES (
        t_id,
        CASE WHEN v_new = 1 THEN 1 ELSE 0 END,
        CASE WHEN v_new = 2 THEN 1 ELSE 0 END,
        CASE WHEN v_new = 3 THEN 1 ELSE 0 END,
        CASE WHEN v_new = 4 THEN 1 ELSE 0 END,
        1,
        now()
      )
      ON CONFLICT (title_id) DO UPDATE SET
        v1_count = GREATEST(0, public.titles_verdict_summary.v1_count - (CASE WHEN v_old = 1 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 1 THEN 1 ELSE 0 END)),
        v2_count = GREATEST(0, public.titles_verdict_summary.v2_count - (CASE WHEN v_old = 2 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 2 THEN 1 ELSE 0 END)),
        v3_count = GREATEST(0, public.titles_verdict_summary.v3_count - (CASE WHEN v_old = 3 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 3 THEN 1 ELSE 0 END)),
        v4_count = GREATEST(0, public.titles_verdict_summary.v4_count - (CASE WHEN v_old = 4 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 4 THEN 1 ELSE 0 END)),
        updated_at = now();
    END IF;

  ELSIF (TG_OP = 'DELETE') THEN
    t_id := OLD.title_id;
    v_old := OLD.verdict;

    UPDATE public.titles_verdict_summary
    SET
      v1_count = GREATEST(0, v1_count - (CASE WHEN v_old = 1 THEN 1 ELSE 0 END)),
      v2_count = GREATEST(0, v2_count - (CASE WHEN v_old = 2 THEN 1 ELSE 0 END)),
      v3_count = GREATEST(0, v3_count - (CASE WHEN v_old = 3 THEN 1 ELSE 0 END)),
      v4_count = GREATEST(0, v4_count - (CASE WHEN v_old = 4 THEN 1 ELSE 0 END)),
      total_count = GREATEST(0, total_count - 1),
      updated_at = now()
    WHERE title_id = t_id;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS ratings_verdict_summary_trigger ON public.ratings;
CREATE TRIGGER ratings_verdict_summary_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.ratings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_verdict_summary_update();

-- 8. Row Level Security (RLS) Configuration

-- 8.1 Ratings RLS
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Ratings viewable by owner or if profile is public" ON public.ratings;
CREATE POLICY "Ratings viewable by owner or if profile is public"
  ON public.ratings
  FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = ratings.user_id AND p.is_private = false
    )
  );

DROP POLICY IF EXISTS "Users can insert own ratings" ON public.ratings;
CREATE POLICY "Users can insert own ratings"
  ON public.ratings
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own ratings" ON public.ratings;
CREATE POLICY "Users can update own ratings"
  ON public.ratings
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own ratings" ON public.ratings;
CREATE POLICY "Users can delete own ratings"
  ON public.ratings
  FOR DELETE
  USING (auth.uid() = user_id);

-- 8.2 Library Entries RLS
ALTER TABLE public.library_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Library entries viewable by owner or if profile is public" ON public.library_entries;
CREATE POLICY "Library entries viewable by owner or if profile is public"
  ON public.library_entries
  FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = library_entries.user_id AND p.is_private = false
    )
  );

DROP POLICY IF EXISTS "Users can insert own library entries" ON public.library_entries;
CREATE POLICY "Users can insert own library entries"
  ON public.library_entries
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own library entries" ON public.library_entries;
CREATE POLICY "Users can update own library entries"
  ON public.library_entries
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own library entries" ON public.library_entries;
CREATE POLICY "Users can delete own library entries"
  ON public.library_entries
  FOR DELETE
  USING (auth.uid() = user_id);

-- 8.3 Reviews RLS
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reviews viewable by owner or if profile is public" ON public.reviews;
CREATE POLICY "Reviews viewable by owner or if profile is public"
  ON public.reviews
  FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = reviews.user_id AND p.is_private = false
    )
  );

DROP POLICY IF EXISTS "Users can insert own reviews" ON public.reviews;
CREATE POLICY "Users can insert own reviews"
  ON public.reviews
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own reviews" ON public.reviews;
CREATE POLICY "Users can update own reviews"
  ON public.reviews
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;
CREATE POLICY "Users can delete own reviews"
  ON public.reviews
  FOR DELETE
  USING (auth.uid() = user_id);

-- 8.4 Review Likes RLS
ALTER TABLE public.review_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Review likes viewable by all" ON public.review_likes;
CREATE POLICY "Review likes viewable by all"
  ON public.review_likes
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Users can insert own review likes" ON public.review_likes;
CREATE POLICY "Users can insert own review likes"
  ON public.review_likes
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND NOT EXISTS (
      SELECT 1 FROM public.reviews r
      WHERE r.id = review_likes.review_id AND r.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete own review likes" ON public.review_likes;
CREATE POLICY "Users can delete own review likes"
  ON public.review_likes
  FOR DELETE
  USING (auth.uid() = user_id);

-- 8.5 Titles Verdict Summary RLS
ALTER TABLE public.titles_verdict_summary ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Verdict summary viewable by all" ON public.titles_verdict_summary;
CREATE POLICY "Verdict summary viewable by all"
  ON public.titles_verdict_summary
  FOR SELECT
  USING (true);
