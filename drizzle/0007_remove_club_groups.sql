-- ==============================================================================
-- Kanon Light Migration 0007: Remove Club Groups, Add Text Posts & Universal Likes
-- ==============================================================================

-- 1. DROP CLUB GROUPS TABLES AND TRIGGERS
DROP TRIGGER IF EXISTS group_member_count_trigger ON public.group_members;
DROP FUNCTION IF EXISTS public.handle_group_member_count();

DROP TABLE IF EXISTS public.group_members CASCADE;
DROP TABLE IF EXISTS public.groups CASCADE;

-- 2. UPDATE POSTS TABLE FOR TEXT POSTS & UNIVERSAL LIKES
-- Remove group_id and post_title columns if present
ALTER TABLE public.posts DROP COLUMN IF EXISTS group_id;
ALTER TABLE public.posts DROP COLUMN IF EXISTS post_title;

-- Ensure body column exists for text_post (max 500 chars)
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS body text NULL;

-- Add like_count column for universal post likes
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS like_count integer NOT NULL DEFAULT 0;

-- Update post_type and payload check constraints
ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_post_type_check;
ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_type_check;

ALTER TABLE public.posts ADD CONSTRAINT posts_post_type_check CHECK (
  post_type IN ('review', 'collection_share', 'badge', 'verdict_share', 'text_post')
);

ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_payload_check;
ALTER TABLE public.posts ADD CONSTRAINT posts_payload_check CHECK (
  (post_type = 'review' AND review_id IS NOT NULL AND collection_id IS NULL AND badge_key IS NULL AND shared_title_id IS NULL AND body IS NULL) OR
  (post_type = 'collection_share' AND collection_id IS NOT NULL AND review_id IS NULL AND badge_key IS NULL AND shared_title_id IS NULL AND body IS NULL) OR
  (post_type = 'badge' AND badge_key IS NOT NULL AND review_id IS NULL AND collection_id IS NULL AND shared_title_id IS NULL AND body IS NULL) OR
  (post_type = 'verdict_share' AND shared_title_id IS NOT NULL AND review_id IS NULL AND collection_id IS NULL AND badge_key IS NULL AND body IS NULL) OR
  (post_type = 'text_post' AND body IS NOT NULL AND review_id IS NULL AND collection_id IS NULL AND badge_key IS NULL AND shared_title_id IS NULL)
);

-- 3. CREATE POST LIKES TABLE & TRIGGER (For non-review post types)
CREATE TABLE IF NOT EXISTS public.post_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT post_likes_post_user_unique UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS post_likes_post_id_idx ON public.post_likes (post_id);
CREATE INDEX IF NOT EXISTS post_likes_user_id_idx ON public.post_likes (user_id);

-- Post like count maintenance trigger
CREATE OR REPLACE FUNCTION public.handle_post_like_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    UPDATE public.posts
    SET like_count = (
      SELECT count(*) FROM public.post_likes WHERE post_id = NEW.post_id
    )
    WHERE id = NEW.post_id;
  ELSIF (TG_OP = 'DELETE') THEN
    UPDATE public.posts
    SET like_count = (
      SELECT count(*) FROM public.post_likes WHERE post_id = OLD.post_id
    )
    WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS post_like_count_trigger ON public.post_likes;
CREATE TRIGGER post_like_count_trigger
  AFTER INSERT OR DELETE ON public.post_likes
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_post_like_count();

-- 4. ROW LEVEL SECURITY (RLS) POLICIES

-- 4.1 Post Likes RLS
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Post likes viewable by all" ON public.post_likes;
CREATE POLICY "Post likes viewable by all"
  ON public.post_likes
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Users can insert own post likes" ON public.post_likes;
CREATE POLICY "Users can insert own post likes"
  ON public.post_likes
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own post likes" ON public.post_likes;
CREATE POLICY "Users can delete own post likes"
  ON public.post_likes
  FOR DELETE
  USING (auth.uid() = user_id);

-- 4.2 Posts RLS update
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Posts viewable according to public timeline rule" ON public.posts;
CREATE POLICY "Posts viewable according to public timeline rule"
  ON public.posts
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = posts.user_id AND p.is_private = false
    )
    OR auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.follows f
      WHERE f.following_id = posts.user_id
        AND f.follower_id = auth.uid()
        AND f.status = 'accepted'
    )
  );

DROP POLICY IF EXISTS "Users can delete own posts or group owner moderation" ON public.posts;
DROP POLICY IF EXISTS "Users can delete own posts" ON public.posts;
CREATE POLICY "Users can delete own posts"
  ON public.posts
  FOR DELETE
  USING (
    auth.uid() = user_id
  );
