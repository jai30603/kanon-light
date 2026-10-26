-- ==============================================================================
-- Kanon Light Migration 0018: Lock Client Read Policies
-- ==============================================================================
--
-- RATIONALE & ARCHITECTURE:
-- In Kanon Light, all client queries are served through Next.js Server Components,
-- Server Actions, and internal API route handlers connecting via the direct
-- backend PostgreSQL connection pool (Drizzle ORM). The direct connection operates
-- with full privileges and does not rely on PostgreSQL Row Level Security (RLS).
--
-- Client roles ('anon', 'authenticated') connecting via the Supabase client SDK
-- only require read access for real-time change events on tables that participate
-- in Supabase Realtime WebSocket publications:
--   1. public.messages
--   2. public.conversation_participants
--   3. public.notifications
--
-- Every other public table in the schema is read exclusively through Drizzle on the
-- server. Exposing SELECT or ALL policies to client roles creates unnecessary attack surfaces
-- for scraping, rate-limit bypassing, or unauthorized access to sensitive or unreleased data.
--
-- AGENTS.md SECURITY CONTRACT:
-- Client roles read nothing directly except messages, conversation_participants, and
-- notifications. New tables get RLS enabled with no policies.
--
-- Rather than relying on hardcoded policy names (where typos or schema drift could cause
-- DROP POLICY IF EXISTS to silently fail), this migration dynamically drops every
-- SELECT and ALL policy on every public table EXCEPT the three Realtime tables.
--
-- EXPECTED RESULT:
-- After running this migration, exactly three SELECT policies remain in public:
--   - public.conversation_participants
--   - public.messages
--   - public.notifications
--
-- VERIFICATION QUERY:
-- select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by tablename;
--
-- ==============================================================================

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND cmd IN ('SELECT', 'ALL')
      AND tablename NOT IN ('messages', 'conversation_participants', 'notifications')
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;
