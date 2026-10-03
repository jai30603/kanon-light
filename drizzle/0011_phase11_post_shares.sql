-- ==============================================================================
-- Migration: 0011_phase11_post_shares.sql
-- Description: Universal share button & shared posts in messages
-- Applied manually by developer in Supabase SQL Editor
-- ==============================================================================

-- 1. Extend public.messages with nullable shared_post_id referencing posts(id) on delete cascade
ALTER TABLE public.messages 
  ADD COLUMN IF NOT EXISTS shared_post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE;

-- 2. Make body nullable (becomes optional caption when sharing a post)
ALTER TABLE public.messages 
  ALTER COLUMN body DROP NOT NULL;

-- 3. Replace body length constraint with content check (body, shared_post_id, or both)
ALTER TABLE public.messages 
  DROP CONSTRAINT IF EXISTS messages_body_length_check;

ALTER TABLE public.messages 
  DROP CONSTRAINT IF EXISTS messages_content_check;

ALTER TABLE public.messages 
  ADD CONSTRAINT messages_content_check CHECK (
    (shared_post_id IS NOT NULL OR (body IS NOT NULL AND char_length(trim(body)) > 0))
    AND (body IS NULL OR char_length(body) <= 2000)
  );

-- 4. Index for efficient shared post message queries and foreign key lookups
CREATE INDEX IF NOT EXISTS messages_shared_post_id_idx ON public.messages (shared_post_id);
