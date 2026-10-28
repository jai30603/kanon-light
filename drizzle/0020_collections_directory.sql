-- ==============================================================================
-- Kanon Light Migration 0020: Collections Directory Schema
-- ==============================================================================
--
-- DRAFT ONLY: DO NOT RUN AUTOMATICALLY VIA CI OR DRIZZLE-KIT.
-- Apply manually in the Supabase SQL Editor if applying to the database.
--
-- Contents:
-- 1. Add directory_unlisted, admin_hidden_from_directory, and featured_at to public.collections
-- 2. Add supporting indexes for directory sorting, filtering, and featured queries
-- 3. Seed app_settings collections_directory_enabled = {"enabled": true}
--
-- No client policies: RLS remains enabled with no client policies (reads and writes
-- occur strictly server-side via Drizzle connection pool).
-- ==============================================================================

-- 1. ALTER COLLECTIONS TABLE
ALTER TABLE public.collections
  ADD COLUMN IF NOT EXISTS directory_unlisted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS admin_hidden_from_directory boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS featured_at timestamp with time zone NULL;

-- 2. SUPPORTING INDEXES FOR DIRECTORY
CREATE INDEX IF NOT EXISTS collections_directory_listing_idx
  ON public.collections (created_at DESC, id DESC)
  WHERE is_public = true AND directory_unlisted = false AND admin_hidden_from_directory = false;

CREATE INDEX IF NOT EXISTS collections_directory_featured_idx
  ON public.collections (featured_at DESC)
  WHERE featured_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS collections_directory_comment_count_idx
  ON public.collections (comment_count DESC, created_at DESC)
  WHERE is_public = true AND directory_unlisted = false AND admin_hidden_from_directory = false;

CREATE INDEX IF NOT EXISTS collection_items_title_id_idx
  ON public.collection_items (title_id);

-- 3. SEED APP SETTING: COLLECTIONS DIRECTORY ENABLED
INSERT INTO public.app_settings (key, value)
VALUES ('collections_directory_enabled', '{"enabled": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

