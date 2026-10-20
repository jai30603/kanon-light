-- 0014_add_tenrai_source.sql
-- Registers Tenrai as a development-only catalog data source.
-- Rights status is strictly 'dev-only' and titles ingested from it are unpublishable.

INSERT INTO public.sources (
  id,
  name,
  rights_status,
  attribution_text,
  terms_url,
  notes
)
VALUES (
  'tenrai',
  'Tenrai / MyAnimeList (dev-only)',
  'dev-only',
  'Data via Tenrai API (development / non-commercial only)',
  'https://api.tenrai.org',
  'Unofficial MyAnimeList REST API adapter for development'
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  rights_status = EXCLUDED.rights_status,
  attribution_text = EXCLUDED.attribution_text,
  terms_url = EXCLUDED.terms_url,
  notes = EXCLUDED.notes;
