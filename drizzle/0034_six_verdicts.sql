-- ==============================================================================
-- Kanon Light Manual Migration 0034: Expand Verdict System from 4 to 6 Tiers
-- ==============================================================================
-- Mapping (old smallint 1..4 -> new smallint 1..6):
--   4 (masterpiece) -> 5 (Peak,   weight 4)
--   3 (recommended) -> 4 (Solid,  weight 3)
--   2 (decent)      -> 3 (Decent, weight 2)
--   1 (skip)        -> 1 (Skip,   weight 0)
--   New tiers starting with 0 rows:
--   6 (GOAT, weight 5)
--   2 (Pass, weight 1)
--   Labels live in src/lib/verdict-config.ts only; the database stores 1..6.
--
-- updated_at IS PRESERVED:
--   The remap UPDATEs would otherwise fire ratings_updated_at_trigger and
--   reviews_updated_at_trigger (BEFORE UPDATE, set updated_at = now()) and make
--   every existing rating and review look freshly edited. Only those two
--   triggers are disabled around the remap UPDATEs and re-enabled right after,
--   inside the same transaction and idempotency guard. All other triggers on
--   ratings (verdict summary, taste invalidation) still fire.
--
-- HOW TO RUN:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0034_six_verdicts.sql
--   (Or execute this entire file inside the Supabase SQL Editor.)
--
-- HOW TO ROLL BACK (if needed before new 2/6 ratings exist, or mapping 6->4, 2->1):
--   BEGIN;
--   ALTER TABLE public.ratings DROP CONSTRAINT IF EXISTS ratings_verdict_check;
--   ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS reviews_verdict_check;
--   -- Preserve updated_at: disable only the two updated_at triggers around the remap.
--   ALTER TABLE public.ratings DISABLE TRIGGER ratings_updated_at_trigger;
--   ALTER TABLE public.reviews DISABLE TRIGGER reviews_updated_at_trigger;
--   UPDATE public.ratings SET verdict = CASE verdict WHEN 6 THEN 4 WHEN 5 THEN 4 WHEN 4 THEN 3 WHEN 3 THEN 2 WHEN 2 THEN 1 ELSE 1 END;
--   UPDATE public.reviews SET verdict = CASE verdict WHEN 6 THEN 4 WHEN 5 THEN 4 WHEN 4 THEN 3 WHEN 3 THEN 2 WHEN 2 THEN 1 ELSE 1 END;
--   ALTER TABLE public.ratings ENABLE TRIGGER ratings_updated_at_trigger;
--   ALTER TABLE public.reviews ENABLE TRIGGER reviews_updated_at_trigger;
--   ALTER TABLE public.ratings ADD CONSTRAINT ratings_verdict_check CHECK (verdict IN (1, 2, 3, 4));
--   ALTER TABLE public.reviews ADD CONSTRAINT reviews_verdict_check CHECK (verdict IN (1, 2, 3, 4));
--   ALTER TABLE public.titles_verdict_summary DROP COLUMN IF EXISTS v5_count, DROP COLUMN IF EXISTS v6_count;
--   -- Then re-apply handle_verdict_summary_update() from drizzle/0002_phase5_ratings.sql
--   -- and recompute titles_verdict_summary + truncate taste_pair_cache.
--   COMMIT;
-- ==============================================================================

BEGIN;

DO $$
DECLARE
  con_name text;
BEGIN
  -- Idempotency guard: only remap rows and alter structure if v5_count does not yet exist
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'titles_verdict_summary'
      AND column_name = 'v5_count'
  ) THEN
    -- 1. Drop existing verdict CHECK constraints on ratings and reviews
    FOR con_name IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON c.conrelid = t.oid
      JOIN pg_namespace n ON t.relnamespace = n.oid
      WHERE n.nspname = 'public'
        AND t.relname = 'ratings'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%verdict%'
    LOOP
      EXECUTE format('ALTER TABLE public.ratings DROP CONSTRAINT IF EXISTS %I', con_name);
    END LOOP;

    FOR con_name IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON c.conrelid = t.oid
      JOIN pg_namespace n ON t.relnamespace = n.oid
      WHERE n.nspname = 'public'
        AND t.relname = 'reviews'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%verdict%'
    LOOP
      EXECUTE format('ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS %I', con_name);
    END LOOP;

    -- 2. Add 6-tier CHECK constraints
    ALTER TABLE public.ratings
      ADD CONSTRAINT ratings_verdict_check CHECK (verdict IN (1, 2, 3, 4, 5, 6));

    ALTER TABLE public.reviews
      ADD CONSTRAINT reviews_verdict_check CHECK (verdict IN (1, 2, 3, 4, 5, 6));

    -- 3. Add v5_count and v6_count to titles_verdict_summary
    ALTER TABLE public.titles_verdict_summary
      ADD COLUMN IF NOT EXISTS v5_count integer NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS v6_count integer NOT NULL DEFAULT 0;

    -- 4. Remap existing 4-tier rows to 6-tier values
    --    (4 masterpiece -> 5, 3 recommended -> 4, 2 decent -> 3, 1 skip -> 1)
    --    Preserve updated_at: disable only the two updated_at triggers for the remap.
    ALTER TABLE public.ratings DISABLE TRIGGER ratings_updated_at_trigger;
    ALTER TABLE public.reviews DISABLE TRIGGER reviews_updated_at_trigger;

    UPDATE public.ratings
    SET verdict = CASE verdict
      WHEN 4 THEN 5
      WHEN 3 THEN 4
      WHEN 2 THEN 3
      WHEN 1 THEN 1
      ELSE verdict
    END;

    UPDATE public.reviews
    SET verdict = CASE verdict
      WHEN 4 THEN 5
      WHEN 3 THEN 4
      WHEN 2 THEN 3
      WHEN 1 THEN 1
      ELSE verdict
    END;

    ALTER TABLE public.ratings ENABLE TRIGGER ratings_updated_at_trigger;
    ALTER TABLE public.reviews ENABLE TRIGGER reviews_updated_at_trigger;

    -- 5. Recompute titles_verdict_summary from remapped ratings, for EVERY row.
    --    5a. Titles with ratings: upsert exact counts (also creates any
    --        missing summary row).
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
      updated_at = now();

    --    5b. Summary rows for titles with no ratings left: zero them, so a
    --        stale old-scale count (e.g. v4 = Masterpiece) is not read as a
    --        new-scale tier (v4 = Solid).
    UPDATE public.titles_verdict_summary s
    SET
      v1_count = 0, v2_count = 0, v3_count = 0,
      v4_count = 0, v5_count = 0, v6_count = 0,
      total_count = 0,
      updated_at = now()
    WHERE NOT EXISTS (SELECT 1 FROM public.ratings r WHERE r.title_id = s.title_id)
      AND (s.v1_count, s.v2_count, s.v3_count, s.v4_count, s.v5_count, s.v6_count, s.total_count)
          IS DISTINCT FROM (0, 0, 0, 0, 0, 0, 0);

    -- 6. Invalidate cached Taste Circle pairs (if table exists)
    IF to_regclass('public.taste_pair_cache') IS NOT NULL THEN
      DELETE FROM public.taste_pair_cache;
    END IF;
  END IF;
END $$;

-- 7. Update trigger function to maintain all 6 verdict count columns
CREATE OR REPLACE FUNCTION public.handle_verdict_summary_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t_id uuid;
  v_old smallint;
  v_new smallint;
BEGIN
  IF (TG_OP = 'INSERT') THEN
    t_id := NEW.title_id;
    v_new := NEW.verdict;

    INSERT INTO public.titles_verdict_summary (
      title_id, v1_count, v2_count, v3_count, v4_count, v5_count, v6_count, total_count, updated_at
    )
    VALUES (
      t_id,
      CASE WHEN v_new = 1 THEN 1 ELSE 0 END,
      CASE WHEN v_new = 2 THEN 1 ELSE 0 END,
      CASE WHEN v_new = 3 THEN 1 ELSE 0 END,
      CASE WHEN v_new = 4 THEN 1 ELSE 0 END,
      CASE WHEN v_new = 5 THEN 1 ELSE 0 END,
      CASE WHEN v_new = 6 THEN 1 ELSE 0 END,
      1,
      now()
    )
    ON CONFLICT (title_id) DO UPDATE SET
      v1_count = public.titles_verdict_summary.v1_count + (CASE WHEN v_new = 1 THEN 1 ELSE 0 END),
      v2_count = public.titles_verdict_summary.v2_count + (CASE WHEN v_new = 2 THEN 1 ELSE 0 END),
      v3_count = public.titles_verdict_summary.v3_count + (CASE WHEN v_new = 3 THEN 1 ELSE 0 END),
      v4_count = public.titles_verdict_summary.v4_count + (CASE WHEN v_new = 4 THEN 1 ELSE 0 END),
      v5_count = public.titles_verdict_summary.v5_count + (CASE WHEN v_new = 5 THEN 1 ELSE 0 END),
      v6_count = public.titles_verdict_summary.v6_count + (CASE WHEN v_new = 6 THEN 1 ELSE 0 END),
      total_count = public.titles_verdict_summary.total_count + 1,
      updated_at = now();

  ELSIF (TG_OP = 'UPDATE') THEN
    t_id := NEW.title_id;
    v_old := OLD.verdict;
    v_new := NEW.verdict;

    IF (v_old != v_new) THEN
      INSERT INTO public.titles_verdict_summary (
        title_id, v1_count, v2_count, v3_count, v4_count, v5_count, v6_count, total_count, updated_at
      )
      VALUES (
        t_id,
        CASE WHEN v_new = 1 THEN 1 ELSE 0 END,
        CASE WHEN v_new = 2 THEN 1 ELSE 0 END,
        CASE WHEN v_new = 3 THEN 1 ELSE 0 END,
        CASE WHEN v_new = 4 THEN 1 ELSE 0 END,
        CASE WHEN v_new = 5 THEN 1 ELSE 0 END,
        CASE WHEN v_new = 6 THEN 1 ELSE 0 END,
        1,
        now()
      )
      ON CONFLICT (title_id) DO UPDATE SET
        v1_count = GREATEST(0, public.titles_verdict_summary.v1_count - (CASE WHEN v_old = 1 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 1 THEN 1 ELSE 0 END)),
        v2_count = GREATEST(0, public.titles_verdict_summary.v2_count - (CASE WHEN v_old = 2 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 2 THEN 1 ELSE 0 END)),
        v3_count = GREATEST(0, public.titles_verdict_summary.v3_count - (CASE WHEN v_old = 3 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 3 THEN 1 ELSE 0 END)),
        v4_count = GREATEST(0, public.titles_verdict_summary.v4_count - (CASE WHEN v_old = 4 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 4 THEN 1 ELSE 0 END)),
        v5_count = GREATEST(0, public.titles_verdict_summary.v5_count - (CASE WHEN v_old = 5 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 5 THEN 1 ELSE 0 END)),
        v6_count = GREATEST(0, public.titles_verdict_summary.v6_count - (CASE WHEN v_old = 6 THEN 1 ELSE 0 END) + (CASE WHEN v_new = 6 THEN 1 ELSE 0 END)),
        updated_at = now();
    END IF;

  ELSIF (TG_OP = 'DELETE') THEN
    t_id := OLD.title_id;
    v_old := OLD.verdict;

    UPDATE public.titles_verdict_summary
    SET
      v1_count = GREATEST(0, v1_count - (CASE WHEN v_old = 1 THEN 1 ELSE 0 END)),
      v2_count = GREATEST(0, v2_count - (CASE WHEN v_old = 2 THEN 1 ELSE 0 END)),
      v3_count = GREATEST(0, v3_count - (CASE WHEN v_old = 3 THEN 1 ELSE 0 END)),
      v4_count = GREATEST(0, v4_count - (CASE WHEN v_old = 4 THEN 1 ELSE 0 END)),
      v5_count = GREATEST(0, v5_count - (CASE WHEN v_old = 5 THEN 1 ELSE 0 END)),
      v6_count = GREATEST(0, v6_count - (CASE WHEN v_old = 6 THEN 1 ELSE 0 END)),
      total_count = GREATEST(0, total_count - 1),
      updated_at = now()
    WHERE title_id = t_id;
  END IF;

  RETURN NULL;
END;
$$;

COMMIT;
