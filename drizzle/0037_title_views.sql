-- ==============================================================================
-- Kanon Light Manual Migration 0037: Daily title page views
-- ==============================================================================
-- WHY:
--   The home page "Trending now" shelf should follow what people open on
--   Kanon Light, not only the source site's popularity rank.
--
-- WHAT IT DOES:
--   1. public.title_views_daily: one row per title per UTC day with a view
--      count. A view is counted once per browser per title per day (the
--      browser remembers it), only while the `viewTrending` switch is on.
--      No user ids, IP addresses or other personal data are stored.
--   2. An index on external_ids(title_id), used to sort "Just announced" by
--      the source's newest entries.
--   3. Data fix: the source reports popularity 0 for entries it has not
--      ranked yet (new announcements). Stored as rank 0, they sorted ahead
--      of the real #1. They become NULL (unranked); the importer now stores
--      NULL for them too.
--
-- ACCESS: RLS on with zero policies, and no client grants (server-only).
--
-- REQUIRES: nothing new. Until this is applied, Trending falls back to
--   catalog popularity and view pings are ignored (the code fails soft).
--
-- SAFE TO RE-RUN: yes (IF NOT EXISTS everywhere).
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.title_views_daily (
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'utc')::date),
  views integer NOT NULL DEFAULT 0 CHECK (views >= 0),
  PRIMARY KEY (title_id, day)
);

-- Trending sums the last 7 days, so it reads by day first.
CREATE INDEX IF NOT EXISTS title_views_daily_day_idx
  ON public.title_views_daily (day, title_id);

CREATE INDEX IF NOT EXISTS external_ids_title_id_idx
  ON public.external_ids (title_id);

UPDATE public.titles
SET source_popularity_rank = NULL
WHERE source_popularity_rank <= 0;

ALTER TABLE public.title_views_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.title_views_daily FROM PUBLIC, anon, authenticated;

COMMIT;
