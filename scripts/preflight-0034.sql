-- ==============================================================================
-- Kanon Light: read-only preflight for drizzle/0034_six_verdicts.sql
-- ==============================================================================
-- READ-ONLY. This file is ONE SELECT statement. It writes nothing, locks
-- nothing beyond normal reads, and changes no settings.
--
-- HOW TO RUN: paste the whole file into the Supabase SQL editor and run it.
-- The editor shows one result table with the columns:
--   area | check_name | status | detail
-- status is OK, WARN, FAIL or INFO. Paste the full table back for review.
--
-- Run it BEFORE making the backup_0034 copies, and again AFTER, so the backup
-- rows (area = 'backup') turn OK.
-- ==============================================================================

WITH
cols AS (
  SELECT table_name, column_name, is_nullable, column_default
  FROM information_schema.columns
  WHERE table_schema = 'public'
),
has_col AS (
  SELECT table_name || '.' || column_name AS tc FROM cols
),
fn AS (
  SELECT p.proname, p.prosrc, p.proconfig,
         md5(regexp_replace(p.prosrc, '[[:space:]]', '', 'g')) AS norm_md5
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
),
trg AS (
  SELECT c.relname AS table_name, t.tgname, p.proname AS function_name,
         CASE t.tgenabled WHEN 'O' THEN 'enabled' WHEN 'D' THEN 'DISABLED'
                          WHEN 'R' THEN 'replica-only' WHEN 'A' THEN 'always' END AS state
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_proc p ON p.oid = t.tgfoid
  WHERE n.nspname = 'public' AND NOT t.tgisinternal
),
markers (migration, check_name, ok) AS (
  VALUES
  ('0000', 'table profiles',                         to_regclass('public.profiles') IS NOT NULL),
  ('0000a','handle_new_user has fallback username',  EXISTS (SELECT 1 FROM fn WHERE proname = 'handle_new_user' AND prosrc ILIKE '%v_fallback_username%')),
  ('0001', 'tables titles, sources, review_queue',   to_regclass('public.titles') IS NOT NULL AND to_regclass('public.sources') IS NOT NULL AND to_regclass('public.review_queue') IS NOT NULL),
  ('0002', 'tables ratings, reviews, library_entries, titles_verdict_summary',
                                                     to_regclass('public.ratings') IS NOT NULL AND to_regclass('public.reviews') IS NOT NULL AND to_regclass('public.library_entries') IS NOT NULL AND to_regclass('public.titles_verdict_summary') IS NOT NULL),
  ('0003', 'tables follows, collections, posts',     to_regclass('public.follows') IS NOT NULL AND to_regclass('public.collections') IS NOT NULL AND to_regclass('public.posts') IS NOT NULL),
  ('0004', 'table notifications',                    to_regclass('public.notifications') IS NOT NULL),
  ('0005', 'title_streaming_links, posts.shared_title_id', to_regclass('public.title_streaming_links') IS NOT NULL AND EXISTS (SELECT 1 FROM has_col WHERE tc = 'posts.shared_title_id')),
  ('0006+0007', 'groups dropped, post_likes and posts.body exist', to_regclass('public.groups') IS NULL AND to_regclass('public.post_likes') IS NOT NULL AND EXISTS (SELECT 1 FROM has_col WHERE tc = 'posts.body')),
  ('0008', 'titles.trailer_youtube_id',              EXISTS (SELECT 1 FROM has_col WHERE tc = 'titles.trailer_youtube_id')),
  ('0009', 'titles.trailer_first_seen_at',           EXISTS (SELECT 1 FROM has_col WHERE tc = 'titles.trailer_first_seen_at')),
  ('0010', 'tables conversations, messages',         to_regclass('public.conversations') IS NOT NULL AND to_regclass('public.messages') IS NOT NULL),
  ('0011', 'messages.shared_post_id',                EXISTS (SELECT 1 FROM has_col WHERE tc = 'messages.shared_post_id')),
  ('0012', 'table news_items',                       to_regclass('public.news_items') IS NOT NULL),
  ('0013', 'reports, profiles.role, profiles.is_suspended', to_regclass('public.reports') IS NOT NULL AND EXISTS (SELECT 1 FROM has_col WHERE tc = 'profiles.role') AND EXISTS (SELECT 1 FROM has_col WHERE tc = 'profiles.is_suspended')),
  ('0015', 'titles.format',                          EXISTS (SELECT 1 FROM has_col WHERE tc = 'titles.format')),
  ('0017', 'comments, app_settings, reviews.comment_count', to_regclass('public.comments') IS NOT NULL AND to_regclass('public.app_settings') IS NOT NULL AND EXISTS (SELECT 1 FROM has_col WHERE tc = 'reviews.comment_count')),
  ('0019', 'comments.reply_to_user_id',              EXISTS (SELECT 1 FROM has_col WHERE tc = 'comments.reply_to_user_id')),
  ('0020', 'collections.directory_unlisted',         EXISTS (SELECT 1 FROM has_col WHERE tc = 'collections.directory_unlisted')),
  ('0021', 'collection_likes, title_favorites, collections.like_count', to_regclass('public.collection_likes') IS NOT NULL AND to_regclass('public.title_favorites') IS NOT NULL AND EXISTS (SELECT 1 FROM has_col WHERE tc = 'collections.like_count')),
  ('0022', 'table user_suspensions',                 to_regclass('public.user_suspensions') IS NOT NULL),
  ('0023', 'user_suspensions.suspended_by nullable', EXISTS (SELECT 1 FROM cols WHERE table_name = 'user_suspensions' AND column_name = 'suspended_by' AND is_nullable = 'YES')),
  ('0024', 'profiles.avatar_color default text-primary', EXISTS (SELECT 1 FROM cols WHERE table_name = 'profiles' AND column_name = 'avatar_color' AND column_default ILIKE '%text-primary%')),
  ('0025', 'index posts_created_at_id_idx',          to_regclass('public.posts_created_at_id_idx') IS NOT NULL),
  ('0026', 'profiles.feed_seen_at',                  EXISTS (SELECT 1 FROM has_col WHERE tc = 'profiles.feed_seen_at')),
  ('0027', 'trigger collection_like_count_trigger',  EXISTS (SELECT 1 FROM trg WHERE tgname = 'collection_like_count_trigger')),
  ('0028', 'handle_new_user has fixed search_path',  EXISTS (SELECT 1 FROM fn WHERE proname = 'handle_new_user' AND array_to_string(proconfig, ',') ILIKE '%search_path%')),
  ('0029', 'profiles.search_indexing_opt_out',       EXISTS (SELECT 1 FROM has_col WHERE tc = 'profiles.search_indexing_opt_out')),
  ('0030', 'taste_pair_cache, taste_ratings_change_trigger', to_regclass('public.taste_pair_cache') IS NOT NULL AND EXISTS (SELECT 1 FROM trg WHERE tgname = 'taste_ratings_change_trigger')),
  ('0031', 'profiles.taste_match_notifications',     EXISTS (SELECT 1 FROM has_col WHERE tc = 'profiles.taste_match_notifications')),
  ('0032', 'table user_badges',                      to_regclass('public.user_badges') IS NOT NULL),
  ('0033', 'tables academy_exams, academy_certifications', to_regclass('public.academy_exams') IS NOT NULL AND to_regclass('public.academy_certifications') IS NOT NULL)
),
expected_triggers (table_name, tgname, function_name) AS (
  VALUES
  ('ratings', 'ratings_updated_at_trigger',      'handle_updated_at'),
  ('ratings', 'ratings_verdict_summary_trigger', 'handle_verdict_summary_update'),
  ('ratings', 'taste_ratings_change_trigger',    'handle_taste_ratings_change'),
  ('reviews', 'reviews_updated_at_trigger',      'handle_updated_at')
),
-- md5 of each function body with all whitespace removed, computed from the files:
--   handle_verdict_summary_update  0002 -> d012a41c53457dc262067899de266077
--                                  0034 -> 650964aa5f5387c5ce812699f6a2e2d1
--   handle_taste_ratings_change    0030 -> bda5ba61fbe234d318c0dab7610a9a23
--   handle_updated_at              0000 -> a3a8dcc15e232b73d3f5c4abfa43f3d8
expected_fn (proname, md5_ok, md5_applied, source) AS (
  VALUES
  ('handle_verdict_summary_update', 'd012a41c53457dc262067899de266077', '650964aa5f5387c5ce812699f6a2e2d1', '0002'),
  ('handle_taste_ratings_change',   'bda5ba61fbe234d318c0dab7610a9a23', NULL,                               '0030'),
  ('handle_updated_at',             'a3a8dcc15e232b73d3f5c4abfa43f3d8', NULL,                               '0000')
),
summary_live AS (
  SELECT title_id,
         count(*) FILTER (WHERE verdict = 1)::int AS v1,
         count(*) FILTER (WHERE verdict = 2)::int AS v2,
         count(*) FILTER (WHERE verdict = 3)::int AS v3,
         count(*) FILTER (WHERE verdict = 4)::int AS v4,
         count(*)::int AS total
  FROM public.ratings
  GROUP BY title_id
)

-- 1. Migrations 0000-0033 present -------------------------------------------
SELECT 'migrations' AS area,
       migration || ': ' || check_name AS check_name,
       CASE WHEN ok THEN 'OK' ELSE 'FAIL' END AS status,
       CASE WHEN ok THEN 'present' ELSE 'missing: apply this migration first' END AS detail
FROM markers

UNION ALL
SELECT 'migrations', '0014: source row tenrai',
       CASE WHEN EXISTS (SELECT 1 FROM public.sources WHERE id::text = 'tenrai') THEN 'OK' ELSE 'WARN' END,
       'seed row only; does not block 0034'

UNION ALL
SELECT 'migrations', '0016: no client write policies in public',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       CASE WHEN count(*) = 0 THEN 'none'
            ELSE string_agg(tablename || ':' || policyname || ' (' || cmd || ')', '; ') END
FROM pg_policies
WHERE schemaname = 'public' AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')

UNION ALL
SELECT 'migrations', '0018: SELECT policies only on messages, conversation_participants, notifications',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       CASE WHEN count(*) = 0 THEN 'none elsewhere'
            ELSE string_agg(tablename || ':' || policyname, '; ') END
FROM pg_policies
WHERE schemaname = 'public' AND cmd = 'SELECT'
  AND tablename NOT IN ('messages', 'conversation_participants', 'notifications')

-- 2. Has 0034 already run? ----------------------------------------------------
UNION ALL
SELECT '0034 state', 'titles_verdict_summary.v5_count',
       CASE WHEN EXISTS (SELECT 1 FROM has_col WHERE tc = 'titles_verdict_summary.v5_count')
            THEN 'WARN' ELSE 'OK' END,
       CASE WHEN EXISTS (SELECT 1 FROM has_col WHERE tc = 'titles_verdict_summary.v5_count')
            THEN 'column exists: 0034 looks already applied; its guard would skip the remap'
            ELSE 'absent: 0034 not applied yet' END

UNION ALL
SELECT '0034 state', 'verdict CHECKs on ' || t.relname,
       CASE WHEN count(c.oid) = 1 THEN 'OK' ELSE 'WARN' END,
       coalesce(string_agg(c.conname || ' = ' || pg_get_constraintdef(c.oid), '; '), 'none found')
FROM pg_class t
JOIN pg_namespace n ON n.oid = t.relnamespace AND n.nspname = 'public'
LEFT JOIN pg_constraint c ON c.conrelid = t.oid AND c.contype = 'c'
                         AND pg_get_constraintdef(c.oid) ILIKE '%verdict%'
WHERE t.relname IN ('ratings', 'reviews')
GROUP BY t.relname

-- 3. Current data -------------------------------------------------------------
UNION ALL
SELECT 'data', 'ratings verdict values',
       CASE WHEN bool_and(verdict BETWEEN 1 AND 4) OR count(*) = 0 THEN 'OK' ELSE 'FAIL' END,
       coalesce(string_agg(verdict || ' x ' || n, ', ' ORDER BY verdict), 'no rows')
FROM (SELECT verdict, count(*) AS n FROM public.ratings GROUP BY verdict) x

UNION ALL
SELECT 'data', 'reviews verdict values',
       CASE WHEN bool_and(verdict BETWEEN 1 AND 4) OR count(*) = 0 THEN 'OK' ELSE 'FAIL' END,
       coalesce(string_agg(verdict || ' x ' || n, ', ' ORDER BY verdict), 'no rows')
FROM (SELECT verdict, count(*) AS n FROM public.reviews GROUP BY verdict) x

UNION ALL
SELECT 'data', 'row counts',
       'INFO',
       'ratings=' || (SELECT count(*) FROM public.ratings)
       || ', reviews=' || (SELECT count(*) FROM public.reviews)
       || ', titles_verdict_summary=' || (SELECT count(*) FROM public.titles_verdict_summary)
       || ', distinct raters=' || (SELECT count(DISTINCT user_id) FROM public.ratings)

UNION ALL
SELECT 'data', 'summary rows that disagree with ratings (v1..v4, total)',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       count(*) || ' titles' || CASE WHEN count(*) > 0
         THEN ', e.g. ' || string_agg(s.title_id::text, ', ') FILTER (WHERE rn <= 5) ELSE '' END
FROM (
  SELECT s.*, row_number() OVER (ORDER BY s.title_id) AS rn
  FROM public.titles_verdict_summary s
  LEFT JOIN summary_live l ON l.title_id = s.title_id
  WHERE (s.v1_count, s.v2_count, s.v3_count, s.v4_count, s.total_count)
        IS DISTINCT FROM (coalesce(l.v1, 0), coalesce(l.v2, 0), coalesce(l.v3, 0), coalesce(l.v4, 0), coalesce(l.total, 0))
) s

UNION ALL
SELECT 'data', 'summary rows for titles with no ratings left (0034 step 5 does not touch these)',
       CASE WHEN count(*) FILTER (WHERE s.total_count <> 0) = 0 THEN 'OK' ELSE 'WARN' END,
       count(*) || ' rows, ' || count(*) FILTER (WHERE s.total_count <> 0) || ' with non-zero counts'
FROM public.titles_verdict_summary s
WHERE NOT EXISTS (SELECT 1 FROM public.ratings r WHERE r.title_id = s.title_id)

UNION ALL
SELECT 'data', 'rated titles with no summary row',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       count(*) || ' titles'
FROM summary_live l
WHERE NOT EXISTS (SELECT 1 FROM public.titles_verdict_summary s WHERE s.title_id = l.title_id)

UNION ALL
SELECT 'data', 'taste_pair_cache rows (0034 deletes all)',
       'INFO',
       CASE WHEN to_regclass('public.taste_pair_cache') IS NULL THEN 'table missing'
            ELSE (xpath('/row/n/text()', query_to_xml('SELECT count(*) AS n FROM public.taste_pair_cache', false, true, '')))[1]::text END

-- 4. Triggers on ratings and reviews -----------------------------------------
UNION ALL
SELECT 'triggers', e.table_name || '.' || e.tgname,
       CASE WHEN t.tgname IS NULL THEN 'FAIL'
            WHEN t.function_name <> e.function_name THEN 'FAIL'
            WHEN t.state <> 'enabled' THEN 'WARN'
            ELSE 'OK' END,
       CASE WHEN t.tgname IS NULL THEN 'missing (0034 DISABLE TRIGGER would error if this is an updated_at trigger)'
            ELSE 'calls ' || t.function_name || ', ' || t.state END
FROM expected_triggers e
LEFT JOIN trg t ON t.table_name = e.table_name AND t.tgname = e.tgname

UNION ALL
SELECT 'triggers', t.table_name || '.' || t.tgname || ' (not expected)',
       'FAIL',
       'calls ' || t.function_name || ', ' || t.state || ': the 0034 remap UPDATEs will fire it; review before applying'
FROM trg t
WHERE t.table_name IN ('ratings', 'reviews')
  AND NOT EXISTS (SELECT 1 FROM expected_triggers e WHERE e.table_name = t.table_name AND e.tgname = t.tgname)

UNION ALL
SELECT 'triggers', 'profiles triggers (taste trigger updates profiles once per rating)',
       'INFO',
       coalesce(string_agg(tgname || ' -> ' || function_name, '; '), 'none')
FROM trg WHERE table_name = 'profiles'

-- 5. Function parity ----------------------------------------------------------
UNION ALL
SELECT 'functions', e.proname || ' matches ' || e.source,
       CASE WHEN f.proname IS NULL THEN 'FAIL'
            WHEN f.norm_md5 = e.md5_ok THEN 'OK'
            WHEN f.norm_md5 = e.md5_applied THEN 'WARN'
            ELSE 'FAIL' END,
       CASE WHEN f.proname IS NULL THEN 'function missing'
            WHEN f.norm_md5 = e.md5_ok THEN 'identical to ' || e.source || ' (whitespace ignored)'
            WHEN f.norm_md5 = e.md5_applied THEN 'already the 0034 version'
            ELSE 'DIFFERS from ' || e.source || ': someone changed it in the live DB; paste pg_get_functiondef for review' END
FROM expected_fn e
LEFT JOIN fn f ON f.proname = e.proname

-- 6. Anything else that uses verdicts ----------------------------------------
UNION ALL
SELECT 'other usages', 'public functions whose source mentions verdict',
       CASE WHEN count(*) FILTER (WHERE proname <> 'handle_verdict_summary_update') = 0 THEN 'OK' ELSE 'WARN' END,
       coalesce(string_agg(proname, ', '), 'none')
FROM fn WHERE prosrc ILIKE '%verdict%'

UNION ALL
SELECT 'other usages', 'views or materialized views mentioning verdict',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       coalesce(string_agg(schemaname || '.' || viewname, ', '), 'none')
FROM (
  SELECT schemaname, viewname FROM pg_views
  WHERE schemaname NOT IN ('pg_catalog', 'information_schema') AND definition ILIKE '%verdict%'
  UNION ALL
  SELECT schemaname, matviewname FROM pg_matviews
  WHERE definition ILIKE '%verdict%'
) v

UNION ALL
SELECT 'other usages', 'columns named like verdict outside ratings/reviews',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       coalesce(string_agg(table_name || '.' || column_name, ', '), 'none')
FROM cols
WHERE column_name ILIKE '%verdict%' AND table_name NOT IN ('ratings', 'reviews')

UNION ALL
SELECT 'other usages', 'CHECK constraints mentioning verdict outside ratings/reviews',
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WARN' END,
       coalesce(string_agg(t.relname || '.' || c.conname || ' = ' || pg_get_constraintdef(c.oid), '; '), 'none')
FROM pg_constraint c
JOIN pg_class t ON t.oid = c.conrelid
JOIN pg_namespace n ON n.oid = t.relnamespace AND n.nspname = 'public'
WHERE c.contype = 'c' AND pg_get_constraintdef(c.oid) ILIKE '%verdict%'
  AND t.relname NOT IN ('ratings', 'reviews')

-- 7. Can the editor role run 0034? -------------------------------------------
UNION ALL
SELECT 'permissions', 'owner of ' || c.relname || ' (DISABLE TRIGGER needs owner)',
       CASE WHEN pg_has_role(current_user, c.relowner, 'USAGE') THEN 'OK' ELSE 'FAIL' END,
       'owner=' || pg_get_userbyid(c.relowner) || ', current_user=' || current_user
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
WHERE c.relname IN ('ratings', 'reviews', 'titles_verdict_summary')

-- 8. Backup ---------------------------------------------------------------------
UNION ALL
SELECT 'backup', 'backup_0034.' || b.t || ' row count matches public.' || b.t,
       CASE WHEN to_regclass('backup_0034.' || b.t) IS NULL THEN 'WARN'
            WHEN (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM backup_0034.%I', b.t), false, true, '')))[1]::text
               = (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM public.%I', b.t), false, true, '')))[1]::text
            THEN 'OK' ELSE 'FAIL' END,
       CASE WHEN to_regclass('backup_0034.' || b.t) IS NULL THEN 'no backup yet: make it before applying 0034'
            ELSE 'backup=' || (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM backup_0034.%I', b.t), false, true, '')))[1]::text
              || ', live=' || (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM public.%I', b.t), false, true, '')))[1]::text END
FROM (VALUES ('ratings'), ('reviews'), ('titles_verdict_summary')) AS b(t)

ORDER BY 1, 2;
