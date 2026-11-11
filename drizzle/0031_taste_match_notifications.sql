-- ==============================================================================
-- Kanon Light Phase 16: Taste Circle Match Notifications (Opt-In)
-- Migration: 0031_taste_match_notifications.sql
-- ==============================================================================

-- 1. Add taste match notification preferences to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS taste_match_notifications boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS taste_last_notified_at timestamptz NULL;

-- 2. Update notifications table check constraints to include 'taste_matches'
-- Drop existing type check constraint
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_type_check;

-- Re-add type check constraint including 'taste_matches'
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'follow_request',
    'follow_accepted',
    'new_follower',
    'review_like',
    'post_like',
    'comment',
    'reply',
    'message',
    'collection_like',
    'taste_matches'
  ));

-- Drop existing type refs check constraint
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_type_refs_check;

-- Re-add type refs check constraint allowing 'taste_matches' without external entity IDs
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_refs_check
  CHECK (
    (type IN ('follow_request', 'follow_accepted', 'new_follower') AND follow_id IS NOT NULL)
    OR
    (type = 'review_like' AND review_id IS NOT NULL AND title_id IS NOT NULL)
    OR
    (type = 'post_like' AND post_id IS NOT NULL)
    OR
    (type IN ('comment', 'reply') AND comment_id IS NOT NULL)
    OR
    (type = 'collection_like' AND collection_id IS NOT NULL)
    OR
    (
      type = 'message'
      AND conversation_id IS NOT NULL
      AND actor_id IS NOT NULL
      AND follow_id IS NULL
      AND review_id IS NULL
      AND title_id IS NULL
      AND comment_id IS NULL
      AND post_id IS NULL
      AND collection_id IS NULL
    )
    OR
    (type = 'taste_matches')
  );

