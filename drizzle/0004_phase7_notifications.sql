-- ==============================================================================
-- Kanon Light Phase 7: Real-Time In-App Notifications & Inbox
-- ==============================================================================

-- 1. Notifications Table
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id uuid NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('follow_request', 'follow_accepted', 'new_follower', 'review_like')),
  follow_id uuid NULL REFERENCES public.follows(id) ON DELETE CASCADE,
  review_id uuid NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  title_id uuid NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notifications_type_refs_check CHECK (
    (type IN ('follow_request', 'follow_accepted', 'new_follower') AND follow_id IS NOT NULL)
    OR
    (type = 'review_like' AND review_id IS NOT NULL AND title_id IS NOT NULL)
  )
);

-- 2. Indexes for Inbox & Unread Count Queries
CREATE INDEX IF NOT EXISTS notifications_recipient_created_idx 
  ON public.notifications (recipient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS notifications_recipient_is_read_idx 
  ON public.notifications (recipient_id, is_read);

-- 3. Row Level Security (RLS)
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Notifications viewable by recipient" ON public.notifications;
CREATE POLICY "Notifications viewable by recipient"
  ON public.notifications
  FOR SELECT
  USING (auth.uid() = recipient_id);

DROP POLICY IF EXISTS "Notifications updateable by recipient" ON public.notifications;
CREATE POLICY "Notifications updateable by recipient"
  ON public.notifications
  FOR UPDATE
  USING (auth.uid() = recipient_id)
  WITH CHECK (auth.uid() = recipient_id);

-- 4. Enable Supabase Realtime Publication for notifications
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN
    NULL;
END $$;
