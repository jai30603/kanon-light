-- 0038: "Interested" fire votes on upcoming titles.
--
-- A member taps the fire on an announced (upcoming) title to say they're
-- interested. The home "Most interested" row ranks upcoming titles by these
-- votes. One row per member per title; tapping again removes it.
--
-- Writes go through the toggleTitleInterestAction server action only.
-- RLS is on with no client policies, and client roles get no grants.
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS public.title_interests (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, title_id)
);

-- Counts per title, and "this week" counts for the ranking.
CREATE INDEX IF NOT EXISTS title_interests_title_idx
  ON public.title_interests (title_id);
CREATE INDEX IF NOT EXISTS title_interests_created_idx
  ON public.title_interests (created_at, title_id);

ALTER TABLE public.title_interests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.title_interests FROM PUBLIC, anon, authenticated;
