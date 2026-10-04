-- ==============================================================================
-- Kanon Light Migration 0012: Phase 13 — News & RSS Aggregation
-- ==============================================================================

-- 1. NEWS ITEMS TABLE
CREATE TABLE IF NOT EXISTS public.news_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type text NOT NULL,
  headline text NOT NULL,
  excerpt text NULL,
  source_name text NOT NULL,
  source_url text NULL,
  submitted_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'approved',
  published_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),

  -- Constraints
  CONSTRAINT news_items_source_type_check CHECK (source_type IN ('rss', 'user', 'admin')),
  CONSTRAINT news_items_status_check CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT news_items_headline_length_check CHECK (char_length(headline) >= 1 AND char_length(headline) <= 200),
  CONSTRAINT news_items_excerpt_length_check CHECK (excerpt IS NULL OR char_length(excerpt) <= 500),
  CONSTRAINT news_items_source_url_check CHECK (
    (source_type = 'admin') OR (source_url IS NOT NULL AND char_length(source_url) >= 1)
  )
);

-- 2. INDEXES
-- Fast ordered queries for approved news feed
CREATE INDEX IF NOT EXISTS news_items_status_published_at_idx 
  ON public.news_items (status, published_at DESC);

-- Submitter lookup for profile/moderation
CREATE INDEX IF NOT EXISTS news_items_submitted_by_idx 
  ON public.news_items (submitted_by);

-- Idempotent deduplication for RSS items (one row per canonical article URL)
CREATE UNIQUE INDEX IF NOT EXISTS news_items_rss_source_url_idx 
  ON public.news_items (source_url) 
  WHERE source_type = 'rss' AND source_url IS NOT NULL;

-- 3. ROW LEVEL SECURITY (RLS)
ALTER TABLE public.news_items ENABLE ROW LEVEL SECURITY;

-- SELECT: Public can view approved news items; submitters can also view their own pending/rejected items
DROP POLICY IF EXISTS "Public can view approved news, users can view own submissions" ON public.news_items;
CREATE POLICY "Public can view approved news, users can view own submissions"
ON public.news_items FOR SELECT
USING (
  status = 'approved'
  OR (auth.uid() IS NOT NULL AND submitted_by = auth.uid())
);

-- INSERT: Authenticated users can insert their own pending news submissions
DROP POLICY IF EXISTS "Authenticated users can submit news" ON public.news_items;
CREATE POLICY "Authenticated users can submit news"
ON public.news_items FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = submitted_by
  AND source_type = 'user'
  AND status = 'pending'
);
