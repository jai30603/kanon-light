-- ==============================================================================
-- Kanon Light Manual Migration 0039: Title relations (franchise lineage)
-- ==============================================================================
-- WHY:
--   Title pages should show the whole franchise in order: Season 1, 2, 3,
--   movies and specials, and the manga, manhwa or novel it came from.
--
-- WHAT IT DOES:
--   1. public.title_relations: one row per link the source lists for a title
--      (Sequel, Prequel, Adaptation, Side Story, ...). The other end is kept
--      as the source's id (related_domain + related_external_id), so a link
--      works as soon as the related title is imported, in any order.
--   2. public.title_relation_checks: when the importer last fetched a title's
--      links, so titles with no links aren't fetched again every run.
--
-- ACCESS: RLS on with zero policies, and no client grants (server-only).
--   Written only by the batch importer (`import:relations`).
--
-- REQUIRES: nothing new. Until this is applied the Franchise section stays
--   hidden and `import:relations` exits without doing anything.
--
-- SAFE TO RE-RUN: yes (IF NOT EXISTS everywhere).
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.title_relations (
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  relation text NOT NULL CHECK (char_length(relation) BETWEEN 1 AND 40),
  -- 'screen' (anime ids) or 'print' (manga, manhwa, novel ids), as in external_ids.
  related_domain text NOT NULL CHECK (related_domain IN ('screen', 'print')),
  related_external_id text NOT NULL CHECK (char_length(related_external_id) BETWEEN 1 AND 20),
  related_name text NOT NULL DEFAULT '' CHECK (char_length(related_name) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (title_id, related_domain, related_external_id, relation)
);

-- Walking links backwards (from the related title to this one).
CREATE INDEX IF NOT EXISTS title_relations_related_idx
  ON public.title_relations (related_domain, related_external_id);

CREATE TABLE IF NOT EXISTS public.title_relation_checks (
  title_id uuid PRIMARY KEY REFERENCES public.titles(id) ON DELETE CASCADE,
  checked_at timestamptz NOT NULL DEFAULT now(),
  relation_count integer NOT NULL DEFAULT 0
);

-- Resolving a link's source id to a catalog title.
CREATE INDEX IF NOT EXISTS external_ids_domain_external_idx
  ON public.external_ids (domain, external_id);

ALTER TABLE public.title_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.title_relation_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.title_relations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.title_relation_checks FROM PUBLIC, anon, authenticated;

COMMIT;
