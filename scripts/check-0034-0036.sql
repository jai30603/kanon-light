-- ==============================================================================
-- Kanon Light: read-only check before and after drizzle/0036_verdict_summary_recount.sql
-- ==============================================================================
-- READ-ONLY. This file is ONE SELECT statement. It writes nothing.
--
-- HOW TO RUN: paste the whole file into the Supabase SQL editor and run it.
-- One result table: area | check_name | status | detail
-- status is OK, WARN, FAIL or INFO. Paste the full table back for review.
--
-- Run it before 0036 (expect WARN rows under "summary") and again after
-- (every "summary" row should be OK).
-- ==============================================================================

WITH
live AS (
  SELECT title_id,
         count(*) FILTER (WHERE verdict = 1) AS v1,
         count(*) FILTER (WHERE verdict = 2) AS v2,
         count(*) FILTER (WHERE verdict = 3) AS v3,
         count(*) FILTER (WHERE verdict = 4) AS v4,
         count(*) FILTER (WHERE verdict = 5) AS v5,
         count(*) FILTER (WHERE verdict = 6) AS v6,
         count(*) AS total
  FROM public.ratings
  GROUP BY title_id
),
has_v6 AS (
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'titles_verdict_summary'
      AND column_name = 'v6_count'
  ) AS ok
),
-- Reads v5/v6 through to_jsonb so the statement still parses if 0034 is missing.
summary AS (
  SELECT s.title_id,
         coalesce((to_jsonb(s) ->> 'v1_count')::int, 0) AS v1,
         coalesce((to_jsonb(s) ->> 'v2_count')::int, 0) AS v2,
         coalesce((to_jsonb(s) ->> 'v3_count')::int, 0) AS v3,
         coalesce((to_jsonb(s) ->> 'v4_count')::int, 0) AS v4,
         coalesce((to_jsonb(s) ->> 'v5_count')::int, 0) AS v5,
         coalesce((to_jsonb(s) ->> 'v6_count')::int, 0) AS v6,
         coalesce((to_jsonb(s) ->> 'total_count')::int, 0) AS total
  FROM public.titles_verdict_summary s
)

-- 1. Which migrations are applied ---------------------------------------------
SELECT 'migrations' AS area, '0034 six verdicts (titles_verdict_summary.v6_count)' AS check_name,
       CASE WHEN (SELECT ok FROM has_v6) THEN 'OK' ELSE 'FAIL' END AS status,
       CASE WHEN (SELECT ok FROM has_v6) THEN 'applied'
            ELSE 'NOT applied: apply 0034 before 0036' END AS detail

UNION ALL
SELECT 'migrations', 'verdict CHECKs on ' || t.relname,
       CASE WHEN count(c.oid) = 1 AND bool_and(pg_get_constraintdef(c.oid) ~ '6') THEN 'OK' ELSE 'WARN' END,
       coalesce(string_agg(c.conname || ' = ' || pg_get_constraintdef(c.oid), '; '), 'none found')
FROM pg_class t
JOIN pg_namespace n ON n.oid = t.relnamespace AND n.nspname = 'public'
LEFT JOIN pg_constraint c ON c.conrelid = t.oid AND c.contype = 'c'
                         AND pg_get_constraintdef(c.oid) ILIKE '%verdict%'
WHERE t.relname IN ('ratings', 'reviews')
GROUP BY t.relname

UNION ALL
SELECT 'migrations', 'summary trigger function counts six tiers',
       CASE WHEN bool_or(p.prosrc ILIKE '%v6_count%') THEN 'OK' ELSE 'FAIL' END,
       CASE WHEN count(p.oid) = 0 THEN 'handle_verdict_summary_update missing'
            WHEN bool_or(p.prosrc ILIKE '%v6_count%') THEN 'handle_verdict_summary_update is the 0034 version'
            ELSE 'handle_verdict_summary_update is still the 4-tier version' END
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
WHERE p.proname = 'handle_verdict_summary_update'

UNION ALL
SELECT 'migrations', '0035 platform v2 (profile_extras, economy_ledger, notifications.club_post_id)',
       'INFO',
       CASE WHEN to_regclass('public.profile_extras') IS NOT NULL
             AND to_regclass('public.economy_ledger') IS NOT NULL
             AND EXISTS (SELECT 1 FROM information_schema.columns
                         WHERE table_schema = 'public' AND table_name = 'notifications'
                           AND column_name = 'club_post_id')
            THEN 'applied' ELSE 'not applied (or only partly)' END

UNION ALL
SELECT 'migrations', 'backup_0034 schema',
       'INFO',
       CASE WHEN to_regnamespace('backup_0034') IS NULL THEN 'absent'
            ELSE 'present: ' || coalesce((SELECT string_agg(c.relname, ', ' ORDER BY c.relname)
                                          FROM pg_class c
                                          WHERE c.relnamespace = to_regnamespace('backup_0034')
                                            AND c.relkind = 'r'), 'no tables') END

-- 2. Verdict values ---------------------------------------------------------------
UNION ALL
SELECT 'data', 'ratings verdict values',
       CASE WHEN count(*) = 0 OR bool_and(verdict BETWEEN 1 AND 6) THEN 'OK' ELSE 'FAIL' END,
       coalesce(string_agg(verdict || ' x ' || n, ', ' ORDER BY verdict), 'no rows')
FROM (SELECT verdict, count(*) AS n FROM public.ratings GROUP BY verdict) x

UNION ALL
SELECT 'data', 'reviews verdict values',
       CASE WHEN count(*) = 0 OR bool_and(verdict BETWEEN 1 AND 6) THEN 'OK' ELSE 'FAIL' END,
       coalesce(string_agg(verdict || ' x ' || n, ', ' ORDER BY verdict), 'no rows')
FROM (SELECT verdict, count(*) AS n FROM public.reviews GROUP BY verdict) x

-- 3. Summary drift (what 0036 fixes) ------------------------------------------
UNION ALL
SELECT 'summary', 'rated titles whose counts disagree with ratings',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       count(*) || ' titles' || CASE WHEN count(*) > 0
         THEN ', e.g. ' || string_agg(title_id::text, ', ') FILTER (WHERE rn <= 5) ELSE '' END
FROM (
  SELECT s.title_id, row_number() OVER (ORDER BY s.title_id) AS rn
  FROM summary s
  JOIN live l ON l.title_id = s.title_id
  WHERE (s.v1, s.v2, s.v3, s.v4, s.v5, s.v6, s.total)
        IS DISTINCT FROM (l.v1::int, l.v2::int, l.v3::int, l.v4::int, l.v5::int, l.v6::int, l.total::int)
) d

UNION ALL
SELECT 'summary', 'titles with no ratings but non-zero counts (stale old-scale rows)',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       count(*) || ' titles' || CASE WHEN count(*) > 0
         THEN ', e.g. ' || string_agg(title_id::text, ', ') FILTER (WHERE rn <= 5) ELSE '' END
FROM (
  SELECT s.title_id, row_number() OVER (ORDER BY s.title_id) AS rn
  FROM summary s
  WHERE NOT EXISTS (SELECT 1 FROM live l WHERE l.title_id = s.title_id)
    AND (s.v1, s.v2, s.v3, s.v4, s.v5, s.v6, s.total) IS DISTINCT FROM (0, 0, 0, 0, 0, 0, 0)
) d

UNION ALL
SELECT 'summary', 'rated titles with no summary row',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       count(*) || ' titles'
FROM live l
WHERE NOT EXISTS (SELECT 1 FROM summary s WHERE s.title_id = l.title_id)

UNION ALL
SELECT 'summary', 'row counts',
       'INFO',
       'ratings=' || (SELECT count(*) FROM public.ratings)
       || ', rated titles=' || (SELECT count(*) FROM live)
       || ', summary rows=' || (SELECT count(*) FROM summary);
