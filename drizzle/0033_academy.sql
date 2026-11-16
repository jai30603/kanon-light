-- ==============================================================================
-- Kanon Light Phase 18: Academy (Pilot) Architecture
-- Migration: 0033_academy.sql
-- Server-only tables: Row Level Security is enabled on all tables with zero policies.
-- Direct client access is strictly prohibited; all reads/writes run server-side.
-- ==============================================================================

-- 1. academy_exams table
CREATE TABLE IF NOT EXISTS public.academy_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CONSTRAINT academy_exams_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  tier text NOT NULL CONSTRAINT academy_exams_tier_check CHECK (tier IN ('bronze', 'silver', 'gold')),
  status text NOT NULL DEFAULT 'draft' CONSTRAINT academy_exams_status_check CHECK (status IN ('draft', 'published', 'archived')),
  created_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. academy_exam_versions table
CREATE TABLE IF NOT EXISTS public.academy_exam_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.academy_exams(id) ON DELETE CASCADE,
  version_number integer NOT NULL CONSTRAINT academy_exam_versions_version_number_check CHECK (version_number >= 1),
  status text NOT NULL DEFAULT 'draft' CONSTRAINT academy_exam_versions_status_check CHECK (status IN ('draft', 'published', 'retired')),
  title text NOT NULL CONSTRAINT academy_exam_versions_title_check CHECK (char_length(title) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '',
  time_limit_seconds integer NOT NULL CONSTRAINT academy_exam_versions_time_limit_check CHECK (time_limit_seconds BETWEEN 60 AND 14400),
  pass_percent smallint NOT NULL CONSTRAINT academy_exam_versions_pass_percent_check CHECK (pass_percent BETWEEN 1 AND 100),
  questions_served integer NOT NULL CONSTRAINT academy_exam_versions_questions_served_check CHECK (questions_served >= 1),
  reveal_policy text NOT NULL CONSTRAINT academy_exam_versions_reveal_policy_check CHECK (reveal_policy IN ('always', 'on_pass', 'never')),
  cooldown_seconds integer NOT NULL DEFAULT 0 CONSTRAINT academy_exam_versions_cooldown_check CHECK (cooldown_seconds >= 0),
  validity_days integer NULL CONSTRAINT academy_exam_versions_validity_days_check CHECK (validity_days > 0),
  published_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academy_exam_versions_exam_version_unique UNIQUE (exam_id, version_number)
);

CREATE UNIQUE INDEX IF NOT EXISTS academy_exam_versions_published_idx
  ON public.academy_exam_versions (exam_id)
  WHERE status = 'published';

-- 3. academy_questions table
CREATE TABLE IF NOT EXISTS public.academy_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.academy_exam_versions(id) ON DELETE CASCADE,
  position integer NOT NULL CONSTRAINT academy_questions_position_check CHECK (position >= 1),
  prompt text NOT NULL CONSTRAINT academy_questions_prompt_check CHECK (char_length(prompt) BETWEEN 1 AND 1000),
  options jsonb NOT NULL CONSTRAINT academy_questions_options_check CHECK (
    jsonb_typeof(options) = 'array' AND
    jsonb_array_length(options) BETWEEN 2 AND 6
  ),
  CONSTRAINT academy_questions_version_position_unique UNIQUE (version_id, position)
);

-- 4. academy_question_keys table (ANSWER KEYS, never selected into client-bound queries)
CREATE TABLE IF NOT EXISTS public.academy_question_keys (
  question_id uuid PRIMARY KEY REFERENCES public.academy_questions(id) ON DELETE CASCADE,
  correct_option_id text NOT NULL,
  explanation text NULL
);

-- 5. academy_attempts table
CREATE TABLE IF NOT EXISTS public.academy_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.academy_exams(id),
  version_id uuid NOT NULL REFERENCES public.academy_exam_versions(id),
  status text NOT NULL DEFAULT 'in_progress' CONSTRAINT academy_attempts_status_check CHECK (status IN ('in_progress', 'submitted', 'expired')),
  served jsonb NOT NULL,
  answers jsonb NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  submitted_at timestamptz NULL,
  score_correct smallint NULL,
  score_total smallint NULL,
  score_percent smallint NULL CONSTRAINT academy_attempts_score_percent_check CHECK (score_percent BETWEEN 0 AND 100),
  passed boolean NULL,
  CONSTRAINT academy_attempts_expiry_check CHECK (expires_at > started_at),
  CONSTRAINT academy_attempts_submission_check CHECK (
    status <> 'submitted' OR (
      submitted_at IS NOT NULL AND
      score_percent IS NOT NULL AND
      passed IS NOT NULL
    )
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS academy_attempts_user_exam_in_progress_idx
  ON public.academy_attempts (user_id, exam_id)
  WHERE status = 'in_progress';

CREATE INDEX IF NOT EXISTS academy_attempts_user_exam_started_idx
  ON public.academy_attempts (user_id, exam_id, started_at DESC);

-- 6. academy_certifications table
CREATE TABLE IF NOT EXISTS public.academy_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.academy_exams(id),
  version_id uuid NOT NULL REFERENCES public.academy_exam_versions(id),
  attempt_id uuid NOT NULL UNIQUE REFERENCES public.academy_attempts(id),
  score_percent smallint NOT NULL CONSTRAINT academy_certifications_score_percent_check CHECK (score_percent BETWEEN 0 AND 100),
  issued_at timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz NULL
);

CREATE INDEX IF NOT EXISTS academy_certifications_user_issued_idx
  ON public.academy_certifications (user_id, issued_at DESC);

-- 7. Enable Row Level Security (RLS) on all 6 tables (zero policies, server-only)
ALTER TABLE public.academy_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_exam_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_question_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_certifications ENABLE ROW LEVEL SECURITY;

-- 8. Trigger Functions & Triggers

-- Trigger (i): academy_exam_versions BEFORE UPDATE
-- If status = 'published', immutable except status -> 'retired'. If 'retired', completely immutable.
CREATE OR REPLACE FUNCTION public.academy_prevent_published_version_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'retired' THEN
    RAISE EXCEPTION 'Retired exam versions are immutable and cannot be updated.';
  END IF;

  IF OLD.status = 'published' THEN
    IF NEW.status = 'retired' AND
       NEW.id = OLD.id AND
       NEW.exam_id = OLD.exam_id AND
       NEW.version_number = OLD.version_number AND
       NEW.title = OLD.title AND
       NEW.description = OLD.description AND
       NEW.time_limit_seconds = OLD.time_limit_seconds AND
       NEW.pass_percent = OLD.pass_percent AND
       NEW.questions_served = OLD.questions_served AND
       NEW.reveal_policy = OLD.reveal_policy AND
       NEW.cooldown_seconds = OLD.cooldown_seconds AND
       (NEW.validity_days IS NOT DISTINCT FROM OLD.validity_days) AND
       (NEW.published_at IS NOT DISTINCT FROM OLD.published_at) AND
       (NEW.created_at IS NOT DISTINCT FROM OLD.created_at) THEN
      RETURN NEW;
    ELSE
      RAISE EXCEPTION 'Published exam versions are immutable except when changing status to retired.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academy_exam_versions_before_update ON public.academy_exam_versions;
CREATE TRIGGER academy_exam_versions_before_update
  BEFORE UPDATE ON public.academy_exam_versions
  FOR EACH ROW
  EXECUTE FUNCTION public.academy_prevent_published_version_mutation();

-- Trigger (ii-a): academy_questions BEFORE INSERT OR UPDATE
-- Questions can only be added or modified on draft versions, and cannot be moved out of a non-draft version.
CREATE OR REPLACE FUNCTION public.academy_prevent_question_mutation_on_non_draft()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_status text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    SELECT status INTO v_status
    FROM public.academy_exam_versions
    WHERE id = OLD.version_id;

    IF v_status IS NOT NULL AND v_status <> 'draft' THEN
      RAISE EXCEPTION 'Cannot update or move questions from a non-draft exam version (version status: %).', v_status;
    END IF;
  END IF;

  SELECT status INTO v_status
  FROM public.academy_exam_versions
  WHERE id = NEW.version_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Owning exam version does not exist.';
  END IF;

  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'Cannot insert or update questions for a non-draft exam version (version status: %).', v_status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academy_questions_before_write ON public.academy_questions;
CREATE TRIGGER academy_questions_before_write
  BEFORE INSERT OR UPDATE ON public.academy_questions
  FOR EACH ROW
  EXECUTE FUNCTION public.academy_prevent_question_mutation_on_non_draft();

-- Trigger (ii-b): academy_question_keys BEFORE INSERT OR UPDATE
-- Question keys can only be added or modified on draft versions, and cannot be moved out of a non-draft version.
CREATE OR REPLACE FUNCTION public.academy_prevent_question_key_mutation_on_non_draft()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_status text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    SELECT v.status INTO v_status
    FROM public.academy_questions q
    JOIN public.academy_exam_versions v ON v.id = q.version_id
    WHERE q.id = OLD.question_id;

    IF v_status IS NOT NULL AND v_status <> 'draft' THEN
      RAISE EXCEPTION 'Cannot update or move question keys from a non-draft exam version (version status: %).', v_status;
    END IF;
  END IF;

  SELECT v.status INTO v_status
  FROM public.academy_questions q
  JOIN public.academy_exam_versions v ON v.id = q.version_id
  WHERE q.id = NEW.question_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Owning question or exam version does not exist.';
  END IF;

  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'Cannot insert or update question keys for a non-draft exam version (version status: %).', v_status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academy_question_keys_before_write ON public.academy_question_keys;
CREATE TRIGGER academy_question_keys_before_write
  BEFORE INSERT OR UPDATE ON public.academy_question_keys
  FOR EACH ROW
  EXECUTE FUNCTION public.academy_prevent_question_key_mutation_on_non_draft();

-- Trigger (iii): academy_certifications BEFORE UPDATE
-- Append-only table: updates are strictly rejected; delete is allowed for profile cascade.
CREATE OR REPLACE FUNCTION public.academy_prevent_certification_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'academy_certifications is append-only and cannot be updated.';
END;
$$;

DROP TRIGGER IF EXISTS academy_certifications_before_update ON public.academy_certifications;
CREATE TRIGGER academy_certifications_before_update
  BEFORE UPDATE ON public.academy_certifications
  FOR EACH ROW
  EXECUTE FUNCTION public.academy_prevent_certification_update();

-- Trigger (iv): academy_exam_versions BEFORE DELETE
-- Exam versions can only be deleted if they are in 'draft' status.
CREATE OR REPLACE FUNCTION public.academy_prevent_exam_version_delete_on_non_draft()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.status <> 'draft' THEN
    RAISE EXCEPTION 'Cannot delete a non-draft exam version (version status: %).', OLD.status;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS academy_exam_versions_before_delete ON public.academy_exam_versions;
CREATE TRIGGER academy_exam_versions_before_delete
  BEFORE DELETE ON public.academy_exam_versions
  FOR EACH ROW
  EXECUTE FUNCTION public.academy_prevent_exam_version_delete_on_non_draft();

-- Trigger (v): academy_questions BEFORE DELETE
-- Questions can only be deleted if the parent version exists and is 'draft'.
-- If parent row no longer exists (cascade from deleting draft version), deletion is allowed.
CREATE OR REPLACE FUNCTION public.academy_prevent_question_delete_on_non_draft()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_status text;
BEGIN
  SELECT status INTO v_status
  FROM public.academy_exam_versions
  WHERE id = OLD.version_id;

  IF v_status IS NOT NULL AND v_status <> 'draft' THEN
    RAISE EXCEPTION 'Cannot delete questions belonging to a non-draft exam version (version status: %).', v_status;
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS academy_questions_before_delete ON public.academy_questions;
CREATE TRIGGER academy_questions_before_delete
  BEFORE DELETE ON public.academy_questions
  FOR EACH ROW
  EXECUTE FUNCTION public.academy_prevent_question_delete_on_non_draft();

-- Trigger (vi): academy_question_keys BEFORE DELETE
-- Question keys can only be deleted if the owning version exists and is 'draft'.
-- If question or version is already gone (cascade), deletion is allowed.
CREATE OR REPLACE FUNCTION public.academy_prevent_question_key_delete_on_non_draft()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_status text;
BEGIN
  SELECT v.status INTO v_status
  FROM public.academy_questions q
  JOIN public.academy_exam_versions v ON v.id = q.version_id
  WHERE q.id = OLD.question_id;

  IF v_status IS NOT NULL AND v_status <> 'draft' THEN
    RAISE EXCEPTION 'Cannot delete question keys belonging to a non-draft exam version (version status: %).', v_status;
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS academy_question_keys_before_delete ON public.academy_question_keys;
CREATE TRIGGER academy_question_keys_before_delete
  BEFORE DELETE ON public.academy_question_keys
  FOR EACH ROW
  EXECUTE FUNCTION public.academy_prevent_question_key_delete_on_non_draft();
