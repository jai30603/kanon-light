-- ==============================================================================
-- 0015_add_novel_title_type_and_external_id_domain.sql
-- 
-- 1. Extends public.titles type check constraint to include 'novel'.
-- 2. Adds nullable format text column on public.titles for original media subtype.
-- 3. Adds domain column on public.external_ids ('screen' | 'print') and backfills
--    existing print titles ('manga', 'manhwa').
-- 4. Replaces unique constraint on public.external_ids with domain-aware
--    (provider, external_id, domain) unique constraint to eliminate ID collisions
--    between anime and print media that share MyAnimeList IDs.
-- ==============================================================================

-- 1. Extend titles.type check constraint
ALTER TABLE public.titles DROP CONSTRAINT IF EXISTS titles_type_check;
ALTER TABLE public.titles ADD CONSTRAINT titles_type_check CHECK (type IN ('anime', 'manga', 'manhwa', 'novel'));

-- 2. Add format column to titles
ALTER TABLE public.titles ADD COLUMN IF NOT EXISTS format text;

-- 3. Add domain column to external_ids and backfill print titles
ALTER TABLE public.external_ids ADD COLUMN IF NOT EXISTS domain text NOT NULL DEFAULT 'screen';

UPDATE public.external_ids e
SET domain = 'print'
FROM public.titles t
WHERE e.title_id = t.id AND t.type IN ('manga', 'manhwa', 'novel');

ALTER TABLE public.external_ids DROP CONSTRAINT IF EXISTS external_ids_domain_check;
ALTER TABLE public.external_ids ADD CONSTRAINT external_ids_domain_check CHECK (domain IN ('screen', 'print'));

-- 4. Update unique constraint on external_ids to be domain-aware
ALTER TABLE public.external_ids DROP CONSTRAINT IF EXISTS external_ids_provider_ext_unique;
ALTER TABLE public.external_ids DROP CONSTRAINT IF EXISTS external_ids_provider_ext_domain_unique;
ALTER TABLE public.external_ids ADD CONSTRAINT external_ids_provider_ext_domain_unique UNIQUE (provider, external_id, domain);
