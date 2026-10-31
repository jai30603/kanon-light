-- Migration 0026: Add feed_seen_at to profiles for unseen-first feed ordering
-- DRAFT ONLY: Do NOT apply automatically. Run manually in Supabase SQL Editor.

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS feed_seen_at timestamptz;
