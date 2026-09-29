-- ==============================================================================
-- Kanon Light Phase 3: Canonical Catalog Schema & Importer Pipeline
-- ==============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- 2. Data Sources Registry
CREATE TABLE IF NOT EXISTS public.sources (
  id text PRIMARY KEY,
  name text NOT NULL,
  rights_status text NOT NULL CHECK (rights_status IN ('dev-only', 'permitted', 'licensed')),
  attribution_text text,
  terms_url text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Seed initial Jikan development source
INSERT INTO public.sources (id, name, rights_status, attribution_text, terms_url, notes, created_at)
VALUES (
  'jikan',
  'Jikan / MyAnimeList',
  'dev-only',
  'Data via Jikan / MyAnimeList (development only)',
  'https://jikan.moe',
  'Development only offline importer',
  now()
) ON CONFLICT (id) DO NOTHING;

-- 3. Canonical Titles Table
CREATE TABLE IF NOT EXISTS public.titles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  type text NOT NULL CHECK (type IN ('anime', 'manga', 'manhwa')),
  title text NOT NULL,
  title_english text,
  title_native text,
  normalized_title text NOT NULL,
  year integer,
  season text,
  status text NOT NULL CHECK (status IN ('finished', 'ongoing', 'upcoming', 'hiatus', 'cancelled', 'unknown')),
  episodes integer CHECK (episodes IS NULL OR episodes >= 0),
  chapters integer CHECK (chapters IS NULL OR chapters >= 0),
  volumes integer CHECK (volumes IS NULL OR volumes >= 0),
  duration_minutes integer CHECK (duration_minutes IS NULL OR duration_minutes >= 0),
  country_of_origin text,
  age_rating text,
  synopsis text,
  synopsis_source text,
  cover_source_url text,
  source_popularity_rank integer,
  primary_source text REFERENCES public.sources(id),
  is_publishable boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for titles
CREATE INDEX IF NOT EXISTS titles_type_idx ON public.titles (type);
CREATE INDEX IF NOT EXISTS titles_year_idx ON public.titles (year);
CREATE INDEX IF NOT EXISTS titles_source_pop_idx ON public.titles (source_popularity_rank);
CREATE INDEX IF NOT EXISTS titles_publishable_pop_idx ON public.titles (is_publishable, source_popularity_rank);
CREATE INDEX IF NOT EXISTS titles_normalized_trgm_idx ON public.titles USING gin (normalized_title gin_trgm_ops);

-- Automatic updated_at trigger for titles
DROP TRIGGER IF EXISTS titles_updated_at_trigger ON public.titles;
CREATE TRIGGER titles_updated_at_trigger
  BEFORE UPDATE ON public.titles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4. Alternative Names
CREATE TABLE IF NOT EXISTS public.title_alt_names (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  name text NOT NULL,
  normalized_name text NOT NULL,
  language text,
  CONSTRAINT title_alt_names_unique_idx UNIQUE (title_id, normalized_name)
);

CREATE INDEX IF NOT EXISTS title_alt_names_trgm_idx ON public.title_alt_names USING gin (normalized_name gin_trgm_ops);

-- 5. Genres & Tags
CREATE TABLE IF NOT EXISTS public.genres (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.title_genres (
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  genre_id uuid NOT NULL REFERENCES public.genres(id) ON DELETE CASCADE,
  PRIMARY KEY (title_id, genre_id)
);

-- 6. Studios & Production Companies
CREATE TABLE IF NOT EXISTS public.studios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.title_studios (
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  studio_id uuid NOT NULL REFERENCES public.studios(id) ON DELETE CASCADE,
  PRIMARY KEY (title_id, studio_id)
);

-- 7. People (Authors, Artists, Directors)
CREATE TABLE IF NOT EXISTS public.people (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.title_people (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  role text NOT NULL,
  CONSTRAINT title_people_unique_idx UNIQUE (title_id, person_id, role)
);

-- 8. External IDs Mapping
CREATE TABLE IF NOT EXISTS public.external_ids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  provider text NOT NULL REFERENCES public.sources(id),
  external_id text NOT NULL,
  CONSTRAINT external_ids_provider_ext_unique UNIQUE (provider, external_id)
);

-- 9. Field-level Provenance
CREATE TABLE IF NOT EXISTS public.provenance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  provider text NOT NULL REFERENCES public.sources(id),
  external_id text NOT NULL,
  field_name text NOT NULL,
  source_value_hash text NOT NULL,
  retrieved_at timestamptz NOT NULL DEFAULT now(),
  pipeline_run_id uuid
);

CREATE INDEX IF NOT EXISTS provenance_title_field_idx ON public.provenance (title_id, field_name);

-- 10. Importer Pipeline Tracking Tables
CREATE TABLE IF NOT EXISTS public.pipeline_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL REFERENCES public.sources(id),
  command text NOT NULL,
  status text NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_log text
);

CREATE TABLE IF NOT EXISTS public.checkpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL REFERENCES public.sources(id),
  operation text NOT NULL,
  last_page integer NOT NULL DEFAULT 1,
  last_external_id text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT checkpoints_source_op_unique UNIQUE (source, operation)
);

CREATE TABLE IF NOT EXISTS public.raw_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL REFERENCES public.sources(id),
  external_id text NOT NULL,
  media_type text NOT NULL,
  payload jsonb NOT NULL,
  hash text NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT raw_records_source_ext_type_unique UNIQUE (source, external_id, media_type)
);

CREATE TABLE IF NOT EXISTS public.ingestion_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_run_id uuid REFERENCES public.pipeline_runs(id) ON DELETE SET NULL,
  source text NOT NULL REFERENCES public.sources(id),
  external_id text,
  media_type text,
  error_stage text NOT NULL,
  error_message text NOT NULL,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.review_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL REFERENCES public.sources(id),
  external_id text NOT NULL,
  candidate_title_id uuid REFERENCES public.titles(id) ON DELETE CASCADE,
  reason text NOT NULL,
  payload jsonb NOT NULL,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT review_queue_source_ext_unique UNIQUE (source, external_id)
);

-- ==============================================================================
-- Row Level Security (RLS)
-- ==============================================================================

-- Public catalog tables: RLS enabled, public read-only, zero client writes
ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Sources viewable by everyone" ON public.sources;
CREATE POLICY "Sources viewable by everyone" ON public.sources FOR SELECT USING (true);

ALTER TABLE public.titles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Published titles viewable by everyone" ON public.titles;
CREATE POLICY "Published titles viewable by everyone" ON public.titles FOR SELECT USING (is_publishable = true);

ALTER TABLE public.title_alt_names ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Alt names viewable by everyone" ON public.title_alt_names;
CREATE POLICY "Alt names viewable by everyone" ON public.title_alt_names FOR SELECT USING (true);

ALTER TABLE public.genres ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Genres viewable by everyone" ON public.genres;
CREATE POLICY "Genres viewable by everyone" ON public.genres FOR SELECT USING (true);

ALTER TABLE public.title_genres ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Title genres viewable by everyone" ON public.title_genres;
CREATE POLICY "Title genres viewable by everyone" ON public.title_genres FOR SELECT USING (true);

ALTER TABLE public.studios ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Studios viewable by everyone" ON public.studios;
CREATE POLICY "Studios viewable by everyone" ON public.studios FOR SELECT USING (true);

ALTER TABLE public.title_studios ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Title studios viewable by everyone" ON public.title_studios;
CREATE POLICY "Title studios viewable by everyone" ON public.title_studios FOR SELECT USING (true);

ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "People viewable by everyone" ON public.people;
CREATE POLICY "People viewable by everyone" ON public.people FOR SELECT USING (true);

ALTER TABLE public.title_people ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Title people viewable by everyone" ON public.title_people;
CREATE POLICY "Title people viewable by everyone" ON public.title_people FOR SELECT USING (true);

-- Importer, raw, and provenance tables: RLS enabled with NO policies (server / direct connection only)
ALTER TABLE public.external_ids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raw_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingestion_errors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_queue ENABLE ROW LEVEL SECURITY;
