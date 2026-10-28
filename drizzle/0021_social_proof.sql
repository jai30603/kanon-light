-- ==============================================================================
-- Kanon Light Migration 0021: Social Proof & Collection Likes Schema
-- ==============================================================================
--
-- DRAFT ONLY: DO NOT RUN AUTOMATICALLY VIA CI OR DRIZZLE-KIT.
-- Apply manually in the Supabase SQL Editor if applying to the database.
--
-- Contents:
-- 1. Create public.title_favorites table with unique constraint and supporting indexes
-- 2. Create public.collection_likes table with unique constraint and supporting indexes
-- 3. Add like_count to public.collections
-- 4. Add share_likes_with_followers to public.profiles
-- 5. Extend public.notifications with collection_id, 'collection_like' type and refs check
-- 6. Seed app_settings social_proof_enabled = {"enabled": true}
--
-- RLS enabled with no client policies (reads and writes occur server-side).
-- ==============================================================================

-- 1. TITLE FAVORITES TABLE
CREATE TABLE IF NOT EXISTS public.title_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT title_favorites_user_title_unique UNIQUE (user_id, title_id)
);

CREATE INDEX IF NOT EXISTS title_favorites_title_user_idx
  ON public.title_favorites (title_id, user_id);

CREATE INDEX IF NOT EXISTS title_favorites_user_created_idx
  ON public.title_favorites (user_id, created_at DESC);

ALTER TABLE public.title_favorites ENABLE ROW LEVEL SECURITY;

-- 2. COLLECTION LIKES TABLE & COLLECTION LIKE COUNT
ALTER TABLE public.collections
  ADD COLUMN IF NOT EXISTS like_count integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.collection_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT collection_likes_user_collection_unique UNIQUE (user_id, collection_id)
);

CREATE INDEX IF NOT EXISTS collection_likes_collection_created_idx
  ON public.collection_likes (collection_id, created_at DESC);

CREATE INDEX IF NOT EXISTS collection_likes_user_created_idx
  ON public.collection_likes (user_id, created_at DESC);

ALTER TABLE public.collection_likes ENABLE ROW LEVEL SECURITY;

-- 3. PROFILES PRIVACY EXTENSION (SHARE LIKES WITH FOLLOWERS)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS share_likes_with_followers boolean NOT NULL DEFAULT true;

-- 4. NOTIFICATIONS EXTENSION (COLLECTION LIKES)
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS collection_id uuid NULL REFERENCES public.collections(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS notifications_collection_id_idx
  ON public.notifications (collection_id);

CREATE UNIQUE INDEX IF NOT EXISTS notifications_unique_collection_like_idx
  ON public.notifications (recipient_id, actor_id, collection_id)
  WHERE type = 'collection_like';

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('follow_request', 'follow_accepted', 'new_follower', 'review_like', 'post_like', 'comment', 'reply', 'message', 'collection_like'));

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
    OR
    (type = 'collection_like' AND collection_id IS NOT NULL)
    OR
    (
      type = 'message'
      AND conversation_id IS NOT NULL
      AND actor_id IS NOT NULL
      AND follow_id IS NULL
      AND review_id IS NULL
      AND title_id IS NULL
      AND comment_id IS NULL
      AND post_id IS NULL
      AND collection_id IS NULL
    )
  );

-- 5. SEED APP SETTING: SOCIAL PROOF ENABLED
INSERT INTO public.app_settings (key, value)
VALUES ('social_proof_enabled', '{"enabled": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

