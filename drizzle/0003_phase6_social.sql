-- ==============================================================================
-- Kanon Light Phase 6: Following System, Collections & Public Post Feed
-- ==============================================================================

-- 1. Follows Table (with request/approval state for private profiles)
CREATE TABLE IF NOT EXISTS public.follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'accepted' CHECK (status IN ('pending', 'accepted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz NULL,
  CONSTRAINT follows_follower_following_unique UNIQUE (follower_id, following_id),
  CONSTRAINT follows_no_self_follow CHECK (follower_id != following_id)
);

CREATE INDEX IF NOT EXISTS follows_follower_id_idx ON public.follows (follower_id);
CREATE INDEX IF NOT EXISTS follows_following_id_idx ON public.follows (following_id);
CREATE INDEX IF NOT EXISTS follows_status_idx ON public.follows (status);
CREATE INDEX IF NOT EXISTS follows_following_status_idx ON public.follows (following_id, status);
CREATE INDEX IF NOT EXISTS follows_follower_status_idx ON public.follows (follower_id, status);

-- 2. Collections Table
CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) >= 1 AND char_length(name) <= 60),
  description text NULL CHECK (description IS NULL OR char_length(description) <= 300),
  is_public boolean NOT NULL DEFAULT true,
  cover_title_id uuid NULL REFERENCES public.titles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS collections_user_id_idx ON public.collections (user_id);
CREATE INDEX IF NOT EXISTS collections_is_public_idx ON public.collections (is_public);
CREATE INDEX IF NOT EXISTS collections_user_public_idx ON public.collections (user_id, is_public);

-- Automatic updated_at trigger for collections
DROP TRIGGER IF EXISTS collections_updated_at_trigger ON public.collections;
CREATE TRIGGER collections_updated_at_trigger
  BEFORE UPDATE ON public.collections
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 3. Collection Items Table (ordered items in a collection)
CREATE TABLE IF NOT EXISTS public.collection_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  added_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT collection_items_unique UNIQUE (collection_id, title_id)
);

CREATE INDEX IF NOT EXISTS collection_items_collection_id_idx ON public.collection_items (collection_id);
CREATE INDEX IF NOT EXISTS collection_items_title_id_idx ON public.collection_items (title_id);
CREATE INDEX IF NOT EXISTS collection_items_order_idx ON public.collection_items (collection_id, position ASC);

-- 4. Public Timeline Posts Table (reviews, collection shares, and future badges)
CREATE TABLE IF NOT EXISTS public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_type text NOT NULL CHECK (post_type IN ('review', 'collection_share', 'badge')),
  review_id uuid NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  collection_id uuid NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  badge_key text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT posts_payload_check CHECK (
    (post_type = 'review' AND review_id IS NOT NULL AND collection_id IS NULL AND badge_key IS NULL) OR
    (post_type = 'collection_share' AND collection_id IS NOT NULL AND review_id IS NULL AND badge_key IS NULL) OR
    (post_type = 'badge' AND badge_key IS NOT NULL AND review_id IS NULL AND collection_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS posts_created_at_idx ON public.posts (created_at DESC);
CREATE INDEX IF NOT EXISTS posts_user_created_at_idx ON public.posts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS posts_review_id_idx ON public.posts (review_id);
CREATE INDEX IF NOT EXISTS posts_collection_id_idx ON public.posts (collection_id);

-- 5. Row Level Security (RLS) Configuration

-- 5.1 Follows RLS
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Follows viewable by involved parties" ON public.follows;
CREATE POLICY "Follows viewable by involved parties"
  ON public.follows
  FOR SELECT
  USING (
    auth.uid() = follower_id OR
    auth.uid() = following_id
  );

DROP POLICY IF EXISTS "Followers can insert follow requests" ON public.follows;
CREATE POLICY "Followers can insert follow requests"
  ON public.follows
  FOR INSERT
  WITH CHECK (
    auth.uid() = follower_id
  );

DROP POLICY IF EXISTS "Involved parties can update follow status" ON public.follows;
CREATE POLICY "Involved parties can update follow status"
  ON public.follows
  FOR UPDATE
  USING (
    auth.uid() = following_id OR
    auth.uid() = follower_id
  )
  WITH CHECK (
    auth.uid() = following_id OR
    auth.uid() = follower_id
  );

DROP POLICY IF EXISTS "Involved parties can delete follows" ON public.follows;
CREATE POLICY "Involved parties can delete follows"
  ON public.follows
  FOR DELETE
  USING (
    auth.uid() = following_id OR
    auth.uid() = follower_id
  );

-- 5.2 Collections RLS
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public collections viewable by all, private by owner" ON public.collections;
CREATE POLICY "Public collections viewable by all, private by owner"
  ON public.collections
  FOR SELECT
  USING (
    is_public = true OR
    auth.uid() = user_id
  );

DROP POLICY IF EXISTS "Users can insert own collections" ON public.collections;
CREATE POLICY "Users can insert own collections"
  ON public.collections
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
  );

DROP POLICY IF EXISTS "Users can update own collections" ON public.collections;
CREATE POLICY "Users can update own collections"
  ON public.collections
  FOR UPDATE
  USING (
    auth.uid() = user_id
  )
  WITH CHECK (
    auth.uid() = user_id
  );

DROP POLICY IF EXISTS "Users can delete own collections" ON public.collections;
CREATE POLICY "Users can delete own collections"
  ON public.collections
  FOR DELETE
  USING (
    auth.uid() = user_id
  );

-- 5.3 Collection Items RLS
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Collection items viewable if parent collection viewable" ON public.collection_items;
CREATE POLICY "Collection items viewable if parent collection viewable"
  ON public.collection_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = collection_items.collection_id
        AND (c.is_public = true OR c.user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Collection items editable by collection owner" ON public.collection_items;
CREATE POLICY "Collection items editable by collection owner"
  ON public.collection_items
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = collection_items.collection_id
        AND c.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = collection_items.collection_id
        AND c.user_id = auth.uid()
    )
  );

-- 5.4 Posts RLS (Public Timeline Rule)
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Posts viewable according to public timeline rule" ON public.posts;
CREATE POLICY "Posts viewable according to public timeline rule"
  ON public.posts
  FOR SELECT
  USING (
    -- Public users' posts are viewable by everyone
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = posts.user_id AND p.is_private = false
    )
    -- Or viewer is the author
    OR auth.uid() = user_id
    -- Or viewer is an accepted follower of the private author
    OR EXISTS (
      SELECT 1 FROM public.follows f
      WHERE f.following_id = posts.user_id
        AND f.follower_id = auth.uid()
        AND f.status = 'accepted'
    )
  );

DROP POLICY IF EXISTS "Users can delete own posts" ON public.posts;
CREATE POLICY "Users can delete own posts"
  ON public.posts
  FOR DELETE
  USING (
    auth.uid() = user_id
  );
