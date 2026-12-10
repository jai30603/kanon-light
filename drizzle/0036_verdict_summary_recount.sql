-- ==============================================================================
-- Kanon Light Manual Migration 0036: Recount every verdict summary row
-- ==============================================================================
-- WHY:
--   0034 (six verdicts) recomputed titles_verdict_summary only for titles that
--   still had ratings. A summary row for a title with no ratings left kept its
--   old 4-tier counts, and after 0034 the columns mean different tiers: a stale
--   v4_count (old Masterpiece) now reads as Solid. A rated title with no summary
--   row at all was not created either.
--
-- WHAT IT DOES (data only, no schema change):
--   1. Rated titles: upsert exact v1..v6 and total counts from public.ratings
--      (creates any missing summary row).
--   2. Titles with no ratings: zero every count on their summary row.
--   Rows that are already correct are not touched.
--
-- REQUIRES: 0034_six_verdicts.sql applied (v5_count and v6_count exist).
--   The guard below raises an error and changes nothing if they are missing.
--
-- SAFE TO RE-RUN: yes. A second run finds nothing to change.
--
-- No triggers fire on titles_verdict_summary, and public.ratings is only read.
--
-- HOW TO RUN: paste this whole file into the Supabase SQL editor and run it.
--
-- ROLLBACK: not needed for correctness (it only makes the summary match the
--   ratings). To keep a copy first:
--   CREATE TABLE backup_0034.titles_verdict_summary_pre_0036 AS
--     TABLE public.titles_verdict_summary;
-- ==============================================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'titles_verdict_summary'
      AND column_name = 'v6_count'
  ) THEN
    RAISE EXCEPTION '0036 needs 0034_six_verdicts.sql applied first (titles_verdict_summary.v6_count is missing)';
  END IF;
END $$;

-- 1. Rated titles: exact counts from ratings, inserting any missing row.
INSERT INTO public.titles_verdict_summary (
  title_id, v1_count, v2_count, v3_count, v4_count, v5_count, v6_count, total_count, updated_at
)
SELECT
  title_id,
  COUNT(*) FILTER (WHERE verdict = 1)::int,
  COUNT(*) FILTER (WHERE verdict = 2)::int,
  COUNT(*) FILTER (WHERE verdict = 3)::int,
  COUNT(*) FILTER (WHERE verdict = 4)::int,
  COUNT(*) FILTER (WHERE verdict = 5)::int,
  COUNT(*) FILTER (WHERE verdict = 6)::int,
  COUNT(*)::int,
  now()
FROM public.ratings
GROUP BY title_id
ON CONFLICT (title_id) DO UPDATE SET
  v1_count = EXCLUDED.v1_count,
  v2_count = EXCLUDED.v2_count,
  v3_count = EXCLUDED.v3_count,
  v4_count = EXCLUDED.v4_count,
  v5_count = EXCLUDED.v5_count,
  v6_count = EXCLUDED.v6_count,
  total_count = EXCLUDED.total_count,
  updated_at = now()
WHERE (
  public.titles_verdict_summary.v1_count, public.titles_verdict_summary.v2_count,
  public.titles_verdict_summary.v3_count, public.titles_verdict_summary.v4_count,
  public.titles_verdict_summary.v5_count, public.titles_verdict_summary.v6_count,
  public.titles_verdict_summary.total_count
) IS DISTINCT FROM (
  EXCLUDED.v1_count, EXCLUDED.v2_count, EXCLUDED.v3_count, EXCLUDED.v4_count,
  EXCLUDED.v5_count, EXCLUDED.v6_count, EXCLUDED.total_count
);

-- 2. Titles with no ratings left: zero their counts.
UPDATE public.titles_verdict_summary s
SET
  v1_count = 0, v2_count = 0, v3_count = 0,
  v4_count = 0, v5_count = 0, v6_count = 0,
  total_count = 0,
  updated_at = now()
WHERE NOT EXISTS (SELECT 1 FROM public.ratings r WHERE r.title_id = s.title_id)
  AND (s.v1_count, s.v2_count, s.v3_count, s.v4_count, s.v5_count, s.v6_count, s.total_count)
      IS DISTINCT FROM (0, 0, 0, 0, 0, 0, 0);

COMMIT;
