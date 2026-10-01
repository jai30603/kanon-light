-- ==============================================================================
-- Kanon Light Phase 9: Community & Club Groups with Discussion Feeds
-- ==============================================================================

-- 1. Groups Table
CREATE TABLE IF NOT EXISTS public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL CHECK (char_length(name) >= 1 AND char_length(name) <= 60),
  description text NULL CHECK (description IS NULL OR char_length(description) <= 300),
  is_public boolean NOT NULL DEFAULT true,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  member_count integer NOT NULL DEFAULT 1 CHECK (member_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS groups_slug_idx ON public.groups (slug);
CREATE INDEX IF NOT EXISTS groups_owner_id_idx ON public.groups (owner_id);
CREATE INDEX IF NOT EXISTS groups_is_public_idx ON public.groups (is_public);
CREATE INDEX IF NOT EXISTS groups_created_at_idx ON public.groups (created_at DESC);
CREATE INDEX IF NOT EXISTS groups_name_trgm_idx ON public.groups USING gin (name gin_trgm_ops);

-- Automatic updated_at trigger for groups
DROP TRIGGER IF EXISTS groups_updated_at_trigger ON public.groups;
CREATE TRIGGER groups_updated_at_trigger
  BEFORE UPDATE ON public.groups
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 2. Group Members Table
CREATE TABLE IF NOT EXISTS public.group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  status text NOT NULL DEFAULT 'accepted' CHECK (status IN ('pending', 'accepted')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz NULL,
  CONSTRAINT group_members_group_user_unique UNIQUE (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS group_members_group_id_idx ON public.group_members (group_id);
CREATE INDEX IF NOT EXISTS group_members_user_id_idx ON public.group_members (user_id);
CREATE INDEX IF NOT EXISTS group_members_status_idx ON public.group_members (status);
CREATE INDEX IF NOT EXISTS group_members_group_status_idx ON public.group_members (group_id, status);
CREATE INDEX IF NOT EXISTS group_members_user_status_idx ON public.group_members (user_id, status);

-- 3. Group Member Count Trigger
CREATE OR REPLACE FUNCTION public.handle_group_member_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    IF (NEW.status = 'accepted') THEN
      UPDATE public.groups
      SET member_count = (
        SELECT count(*) FROM public.group_members
        WHERE group_id = NEW.group_id AND status = 'accepted'
      )
      WHERE id = NEW.group_id;
    END IF;
  ELSIF (TG_OP = 'UPDATE') THEN
    IF (OLD.status != NEW.status) THEN
      UPDATE public.groups
      SET member_count = (
        SELECT count(*) FROM public.group_members
        WHERE group_id = NEW.group_id AND status = 'accepted'
      )
      WHERE id = NEW.group_id;
    END IF;
  ELSIF (TG_OP = 'DELETE') THEN
    IF (OLD.status = 'accepted') THEN
      UPDATE public.groups
      SET member_count = (
        SELECT count(*) FROM public.group_members
        WHERE group_id = OLD.group_id AND status = 'accepted'
      )
      WHERE id = OLD.group_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS group_member_count_trigger ON public.group_members;
CREATE TRIGGER group_member_count_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.group_members
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_group_member_count();

-- 4. Extend Posts Table for Group Posts
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS group_id uuid NULL REFERENCES public.groups(id) ON DELETE CASCADE;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS post_title text NULL;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS body text NULL;

CREATE INDEX IF NOT EXISTS posts_group_id_idx ON public.posts (group_id);

-- Drop previous type & payload checks if they exist
ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_post_type_check;
ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_type_check;

ALTER TABLE public.posts ADD CONSTRAINT posts_post_type_check CHECK (
  post_type IN ('review', 'collection_share', 'badge', 'verdict_share', 'group_post')
);

ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_payload_check;
ALTER TABLE public.posts ADD CONSTRAINT posts_payload_check CHECK (
  (post_type = 'review' AND review_id IS NOT NULL AND collection_id IS NULL AND badge_key IS NULL AND shared_title_id IS NULL AND group_id IS NULL AND post_title IS NULL AND body IS NULL) OR
  (post_type = 'collection_share' AND collection_id IS NOT NULL AND review_id IS NULL AND badge_key IS NULL AND shared_title_id IS NULL AND group_id IS NULL AND post_title IS NULL AND body IS NULL) OR
  (post_type = 'badge' AND badge_key IS NOT NULL AND review_id IS NULL AND collection_id IS NULL AND shared_title_id IS NULL AND group_id IS NULL AND post_title IS NULL AND body IS NULL) OR
  (post_type = 'verdict_share' AND shared_title_id IS NOT NULL AND review_id IS NULL AND collection_id IS NULL AND badge_key IS NULL AND group_id IS NULL AND post_title IS NULL AND body IS NULL) OR
  (post_type = 'group_post' AND group_id IS NOT NULL AND body IS NOT NULL AND review_id IS NULL AND collection_id IS NULL AND badge_key IS NULL AND shared_title_id IS NULL)
);

-- 5. Row Level Security (RLS) Policies

-- 5.1 Groups RLS
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Groups viewable by public, members, or owner" ON public.groups;
CREATE POLICY "Groups viewable by public, members, or owner"
  ON public.groups
  FOR SELECT
  USING (
    is_public = true OR
    auth.uid() = owner_id OR
    EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = groups.id
        AND gm.user_id = auth.uid()
        AND gm.status = 'accepted'
    )
  );

DROP POLICY IF EXISTS "Authenticated users can create groups" ON public.groups;
CREATE POLICY "Authenticated users can create groups"
  ON public.groups
  FOR INSERT
  WITH CHECK (
    auth.uid() = owner_id
  );

DROP POLICY IF EXISTS "Group owners can update own groups" ON public.groups;
CREATE POLICY "Group owners can update own groups"
  ON public.groups
  FOR UPDATE
  USING (
    auth.uid() = owner_id
  )
  WITH CHECK (
    auth.uid() = owner_id
  );

DROP POLICY IF EXISTS "Group owners can delete own groups" ON public.groups;
CREATE POLICY "Group owners can delete own groups"
  ON public.groups
  FOR DELETE
  USING (
    auth.uid() = owner_id
  );

-- 5.2 Group Members RLS
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Group members viewable according to group privacy and membership" ON public.group_members;
CREATE POLICY "Group members viewable according to group privacy and membership"
  ON public.group_members
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.groups g
      WHERE g.id = group_members.group_id AND g.is_public = true
    )
    OR auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.groups g
      WHERE g.id = group_members.group_id AND g.owner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_members.group_id
        AND gm.user_id = auth.uid()
        AND gm.status = 'accepted'
    )
  );

DROP POLICY IF EXISTS "Users can request to join or join groups" ON public.group_members;
CREATE POLICY "Users can request to join or join groups"
  ON public.group_members
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM public.groups g
      WHERE g.id = group_members.group_id AND g.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Group owner can manage membership status and roles" ON public.group_members;
CREATE POLICY "Group owner can manage membership status and roles"
  ON public.group_members
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.groups g
      WHERE g.id = group_members.group_id AND g.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.groups g
      WHERE g.id = group_members.group_id AND g.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can leave and owners can remove members" ON public.group_members;
CREATE POLICY "Users can leave and owners can remove members"
  ON public.group_members
  FOR DELETE
  USING (
    (auth.uid() = user_id AND role != 'owner') OR
    (
      EXISTS (
        SELECT 1 FROM public.groups g
        WHERE g.id = group_members.group_id AND g.owner_id = auth.uid()
      )
      AND role != 'owner'
    )
  );

-- 5.3 Update Posts RLS for Group Posts
DROP POLICY IF EXISTS "Posts viewable according to public timeline rule" ON public.posts;
CREATE POLICY "Posts viewable according to public timeline rule"
  ON public.posts
  FOR SELECT
  USING (
    (
      post_type IN ('review', 'collection_share', 'badge', 'verdict_share')
      AND (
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
      )
    )
    OR (
      post_type = 'group_post'
      AND (
        EXISTS (
          SELECT 1 FROM public.groups g
          WHERE g.id = posts.group_id AND (g.is_public = true OR g.owner_id = auth.uid())
        )
        OR EXISTS (
          SELECT 1 FROM public.group_members gm
          WHERE gm.group_id = posts.group_id
            AND gm.user_id = auth.uid()
            AND gm.status = 'accepted'
        )
      )
    )
  );

DROP POLICY IF EXISTS "Users can delete own posts or group owner moderation" ON public.posts;
DROP POLICY IF EXISTS "Users can delete own posts" ON public.posts;
CREATE POLICY "Users can delete own posts or group owner moderation"
  ON public.posts
  FOR DELETE
  USING (
    auth.uid() = user_id
    OR (
      posts.group_id IS NOT NULL AND
      EXISTS (
        SELECT 1 FROM public.groups g
        WHERE g.id = posts.group_id AND g.owner_id = auth.uid()
      )
    )
  );
