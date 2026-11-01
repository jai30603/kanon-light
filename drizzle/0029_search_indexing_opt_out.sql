-- Migration 0029: User Search Engine Indexing Opt-Out
-- Adds a boolean column search_indexing_opt_out to public.profiles.
-- Default is false (public accounts are indexable unless opted out).
-- When true, the user's public profile and collections emit noindex and are excluded from sitemaps.
-- Private accounts are never indexable regardless of this setting.

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS search_indexing_opt_out boolean NOT NULL DEFAULT false;
