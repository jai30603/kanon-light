-- ==============================================================================
-- Kanon Light Migration 0017: Comments on Reviews & Collections
-- ==============================================================================

-- 1. APP SETTINGS TABLE (Feature switches only, never secrets)
-- Read via server code; client SELECT policy is admin-only (no public read).
-- No client write policies: server actions write through the direct connection.
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view app settings" ON public.app_settings;
DROP POLICY IF EXISTS "App settings viewable by everyone" ON public.app_settings;
DROP POLICY IF EXISTS "App settings modifiable by admins only" ON public.app_settings;
CREATE POLICY "Admins can view app settings"
  ON public.app_settings FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

INSERT INTO public.app_settings (key, value)
VALUES ('comments_enabled', '{"enabled": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 2. ALTER REVIEWS & COLLECTIONS (COLUMNS & DEFAULT FLAGS)
ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS comment_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS comments_disabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS comments_admin_locked boolean NOT NULL DEFAULT false;

ALTER TABLE public.collections
  ADD COLUMN IF NOT EXISTS comment_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS comments_disabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS comments_admin_locked boolean NOT NULL DEFAULT false;

-- 3. COMMENTS TABLE
CREATE TABLE IF NOT EXISTS public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  collection_id uuid NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id uuid NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  body text NOT NULL,
  contains_spoilers boolean NOT NULL DEFAULT false,
  deleted_at timestamp with time zone NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),

  -- Target check: exactly one of review_id or collection_id must be set
  CONSTRAINT comments_target_check CHECK (
    (review_id IS NOT NULL AND collection_id IS NULL) OR
    (review_id IS NULL AND collection_id IS NOT NULL)
  ),
  -- Body check: active comment must have 1-500 trimmed chars; tombstoned comment must have empty body
  CONSTRAINT comments_body_check CHECK (
    (deleted_at IS NULL AND char_length(trim(body)) >= 1 AND char_length(body) <= 500)
    OR
    (deleted_at IS NOT NULL AND body = '')
  )
);

-- 4. COMMENTS INDEXES
CREATE INDEX IF NOT EXISTS comments_review_top_level_idx
  ON public.comments (review_id, created_at DESC, id)
  WHERE parent_id IS NULL AND review_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS comments_collection_top_level_idx
  ON public.comments (collection_id, created_at DESC, id)
  WHERE parent_id IS NULL AND collection_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS comments_replies_idx
  ON public.comments (parent_id, created_at, id)
  WHERE parent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS comments_author_idx
  ON public.comments (author_id, created_at DESC);

-- 5. DEPTH & TARGET INTEGRITY TRIGGER (Max 1 level of replies; cannot reply to deleted comment; target must match parent)
CREATE OR REPLACE FUNCTION public.check_comment_depth_and_target()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent public.comments%ROWTYPE;
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    SELECT * INTO v_parent FROM public.comments WHERE id = NEW.parent_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Parent comment does not exist';
    END IF;
    -- Parent must be top-level (parent_id must be NULL)
    IF v_parent.parent_id IS NOT NULL THEN
      RAISE EXCEPTION 'Replies to replies are not allowed (maximum depth is 1 level)';
    END IF;
    -- Cannot reply to a tombstoned / deleted comment (checked on INSERT only;
    -- updates to existing replies must not be blocked if the parent was subsequently deleted)
    IF (TG_OP = 'INSERT' AND v_parent.deleted_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Cannot reply to a deleted comment';
    END IF;
    -- Target must match parent's target exactly
    IF (NEW.review_id IS DISTINCT FROM v_parent.review_id) OR
       (NEW.collection_id IS DISTINCT FROM v_parent.collection_id) THEN
      RAISE EXCEPTION 'Reply target must match the parent comment target';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_comment_depth_and_target ON public.comments;
CREATE TRIGGER trg_check_comment_depth_and_target
BEFORE INSERT OR UPDATE ON public.comments
FOR EACH ROW
EXECUTE FUNCTION public.check_comment_depth_and_target();

-- 6. TRIGGER-MAINTAINED COMMENT_COUNT ON REVIEWS AND COLLECTIONS
CREATE OR REPLACE FUNCTION public.maintain_comment_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    IF (NEW.deleted_at IS NULL) THEN
      IF (NEW.review_id IS NOT NULL) THEN
        UPDATE public.reviews SET comment_count = comment_count + 1 WHERE id = NEW.review_id;
      ELSIF (NEW.collection_id IS NOT NULL) THEN
        UPDATE public.collections SET comment_count = comment_count + 1 WHERE id = NEW.collection_id;
      END IF;
    END IF;
    RETURN NEW;
  ELSIF (TG_OP = 'UPDATE') THEN
    -- Transitioning to tombstone (soft-delete): decrement active count
    IF (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL) THEN
      IF (NEW.review_id IS NOT NULL) THEN
        UPDATE public.reviews SET comment_count = GREATEST(0, comment_count - 1) WHERE id = NEW.review_id;
      ELSIF (NEW.collection_id IS NOT NULL) THEN
        UPDATE public.collections SET comment_count = GREATEST(0, comment_count - 1) WHERE id = NEW.collection_id;
      END IF;
    -- Reversing tombstone (if ever restored): increment active count
    ELSIF (OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL) THEN
      IF (NEW.review_id IS NOT NULL) THEN
        UPDATE public.reviews SET comment_count = comment_count + 1 WHERE id = NEW.review_id;
      ELSIF (NEW.collection_id IS NOT NULL) THEN
        UPDATE public.collections SET comment_count = comment_count + 1 WHERE id = NEW.collection_id;
      END IF;
    END IF;
    RETURN NEW;
  ELSIF (TG_OP = 'DELETE') THEN
    IF (OLD.deleted_at IS NULL) THEN
      IF (OLD.review_id IS NOT NULL) THEN
        UPDATE public.reviews SET comment_count = GREATEST(0, comment_count - 1) WHERE id = OLD.review_id;
      ELSIF (OLD.collection_id IS NOT NULL) THEN
        UPDATE public.collections SET comment_count = GREATEST(0, comment_count - 1) WHERE id = OLD.collection_id;
      END IF;
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_maintain_comment_count ON public.comments;
CREATE TRIGGER trg_maintain_comment_count
AFTER INSERT OR UPDATE OR DELETE ON public.comments
FOR EACH ROW
EXECUTE FUNCTION public.maintain_comment_count();

-- 7. ORPHAN TOMBSTONE CLEANUP TRIGGER
-- When the last reply of a tombstoned top-level comment is removed, delete the tombstone row.
CREATE OR REPLACE FUNCTION public.handle_orphan_tombstone()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent_deleted_at timestamp with time zone;
BEGIN
  IF (OLD.parent_id IS NOT NULL) THEN
    SELECT deleted_at INTO v_parent_deleted_at
    FROM public.comments
    WHERE id = OLD.parent_id;

    IF (v_parent_deleted_at IS NOT NULL) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.comments
        WHERE parent_id = OLD.parent_id
      ) THEN
        DELETE FROM public.comments WHERE id = OLD.parent_id;
      END IF;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_handle_orphan_tombstone ON public.comments;
CREATE TRIGGER trg_handle_orphan_tombstone
AFTER DELETE ON public.comments
FOR EACH ROW
EXECUTE FUNCTION public.handle_orphan_tombstone();

-- 8. NOTIFICATIONS SCHEMA EXTENSIONS
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS comment_id uuid NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS post_id uuid NULL REFERENCES public.posts(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS notifications_comment_id_idx
  ON public.notifications (comment_id);

CREATE INDEX IF NOT EXISTS notifications_post_id_idx
  ON public.notifications (post_id);

CREATE UNIQUE INDEX IF NOT EXISTS notifications_unique_post_like_idx
  ON public.notifications (recipient_id, actor_id, post_id)
  WHERE type = 'post_like';

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('follow_request', 'follow_accepted', 'new_follower', 'review_like', 'post_like', 'comment', 'reply'));

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_refs_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_refs_check
  CHECK (
    (type IN ('follow_request', 'follow_accepted', 'new_follower') AND follow_id IS NOT NULL)
    OR
    (type = 'review_like' AND review_id IS NOT NULL AND title_id IS NOT NULL)
    OR
    (type = 'post_like' AND post_id IS NOT NULL)
    OR
    (type IN ('comment', 'reply') AND comment_id IS NOT NULL)
  );

-- 9. REPORTS TARGET TYPE EXTENSION
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_target_type_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_target_type_check
  CHECK (target_type IN ('user', 'review', 'post', 'collection', 'message', 'news_item', 'comment'));

-- 10. ROW LEVEL SECURITY (RLS) FOR COMMENTS (SELECT policy only)
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Comments viewable based on target visibility" ON public.comments;
CREATE POLICY "Comments viewable based on target visibility"
ON public.comments FOR SELECT
USING (
  -- Review target visibility (author public, viewer is author, or accepted follower)
  (
    review_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.reviews r
      INNER JOIN public.profiles p ON p.id = r.user_id
      WHERE r.id = comments.review_id AND (
        p.is_private = false
        OR r.user_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.follows f
          WHERE f.following_id = r.user_id
            AND f.follower_id = auth.uid()
            AND f.status = 'accepted'
        )
      )
    )
  )
  OR
  -- Collection target visibility (public collection or owner)
  (
    collection_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = comments.collection_id AND (
        c.is_public = true
        OR c.user_id = auth.uid()
      )
    )
  )
);
