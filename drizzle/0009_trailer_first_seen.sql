-- ==============================================================================
-- Kanon Light Migration 0009: Add trailer_first_seen_at to titles
-- Tracks when a title's trailer was first recorded/discovered by Kanon Light
-- ==============================================================================

ALTER TABLE public.titles ADD COLUMN IF NOT EXISTS trailer_first_seen_at timestamp with time zone NULL;
