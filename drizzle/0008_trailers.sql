-- ==============================================================================
-- Kanon Light Migration 0008: Add Anime Trailers
-- ==============================================================================

-- Add trailer_youtube_id column to titles table
ALTER TABLE public.titles ADD COLUMN IF NOT EXISTS trailer_youtube_id text NULL;
