-- 0005_phase8_share.sql
-- Phase 8 Migration: Streaming Links and Verdict Share Posts
-- To be manually executed in the Supabase SQL Editor.

-- ============================================================
-- 1. TITLE STREAMING LINKS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.title_streaming_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  platform_name text NOT NULL,
  url text NOT NULL,
  source_id text NOT NULL DEFAULT 'jikan' REFERENCES public.sources(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT title_streaming_links_unique UNIQUE (title_id, platform_name, url)
);

CREATE INDEX IF NOT EXISTS title_streaming_links_title_id_idx ON public.title_streaming_links (title_id);

-- Enable RLS on title_streaming_links
ALTER TABLE public.title_streaming_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Streaming links viewable for publishable titles" ON public.title_streaming_links;
CREATE POLICY "Streaming links viewable for publishable titles"
  ON public.title_streaming_links
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.titles
      WHERE titles.id = title_streaming_links.title_id
        AND titles.is_publishable = true
    )
  );

-- ============================================================
-- 2. EXTEND POSTS TABLE FOR VERDICT SHARES
-- ============================================================
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS shared_title_id uuid NULL REFERENCES public.titles(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS posts_shared_title_id_idx ON public.posts (shared_title_id);

-- Drop previous type & payload checks if they exist
ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_post_type_check;
ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_type_check;

ALTER TABLE public.posts ADD CONSTRAINT posts_post_type_check CHECK (
  post_type IN ('review', 'collection_share', 'badge', 'verdict_share')
);

ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_payload_check;
ALTER TABLE public.posts ADD CONSTRAINT posts_payload_check CHECK (
  (post_type = 'review' AND review_id IS NOT NULL AND collection_id IS NULL AND badge_key IS NULL AND shared_title_id IS NULL) OR
  (post_type = 'collection_share' AND collection_id IS NOT NULL AND review_id IS NULL AND badge_key IS NULL AND shared_title_id IS NULL) OR
  (post_type = 'badge' AND badge_key IS NOT NULL AND review_id IS NULL AND collection_id IS NULL AND shared_title_id IS NULL) OR
  (post_type = 'verdict_share' AND shared_title_id IS NOT NULL AND review_id IS NULL AND collection_id IS NULL AND badge_key IS NULL)
);
