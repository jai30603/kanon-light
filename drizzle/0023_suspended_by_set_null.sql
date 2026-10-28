-- ==============================================================================
-- Kanon Light Migration 0023: Allow Nullable suspended_by in user_suspensions
-- ==============================================================================
--
-- DRAFT ONLY: DO NOT RUN AUTOMATICALLY VIA CI OR DRIZZLE-KIT.
-- Apply manually in the Supabase SQL Editor if applying to the database.
--
-- Contents:
-- 1. Alter public.user_suspensions.suspended_by to DROP NOT NULL
-- 2. Drop existing foreign key constraint on suspended_by dynamically via pg_constraint
-- 3. Re-add foreign key constraint with ON DELETE SET NULL
-- ==============================================================================

ALTER TABLE public.user_suspensions ALTER COLUMN suspended_by DROP NOT NULL;

DO $$
DECLARE
  fk_name text;
BEGIN
  -- Find foreign key constraint on user_suspensions.suspended_by
  SELECT con.conname INTO fk_name
  FROM pg_constraint con
  JOIN pg_attribute att
    ON att.attrelid = con.conrelid
   AND att.attnum = ANY(con.conkey)
  WHERE con.conrelid = 'public.user_suspensions'::regclass
    AND con.contype = 'f'
    AND att.attname = 'suspended_by';

  IF fk_name IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.user_suspensions DROP CONSTRAINT ' || quote_ident(fk_name);
  END IF;

  -- Re-add constraint with ON DELETE SET NULL if not already present
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint con
    JOIN pg_attribute att
      ON att.attrelid = con.conrelid
     AND att.attnum = ANY(con.conkey)
    WHERE con.conrelid = 'public.user_suspensions'::regclass
      AND con.contype = 'f'
      AND att.attname = 'suspended_by'
      AND con.confdeltype = 'n'
  ) THEN
    ALTER TABLE public.user_suspensions
      ADD CONSTRAINT user_suspensions_suspended_by_fkey
      FOREIGN KEY (suspended_by)
      REFERENCES public.profiles(id)
      ON DELETE SET NULL;
  END IF;
END $$;

