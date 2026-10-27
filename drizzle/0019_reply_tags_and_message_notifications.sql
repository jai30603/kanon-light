-- ==============================================================================
-- Kanon Light Migration 0019: Reply Tags and Message Notifications Schema
-- ==============================================================================

-- 1. COMMENTS TABLE EXTENSIONS (REPLY TAGS)
-- Flat depth=1 reply tagging referencing the author being replied to.
-- Only replies (parent_id IS NOT NULL) may have reply_to_user_id set.
ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS reply_to_user_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS comments_reply_to_user_id_idx
  ON public.comments (reply_to_user_id)
  WHERE reply_to_user_id IS NOT NULL;

ALTER TABLE public.comments DROP CONSTRAINT IF EXISTS comments_reply_to_user_check;
ALTER TABLE public.comments ADD CONSTRAINT comments_reply_to_user_check
  CHECK (reply_to_user_id IS NULL OR parent_id IS NOT NULL);

-- 2. NOTIFICATIONS TABLE EXTENSIONS (CHAT MESSAGES)
-- Direct messaging notification referencing the active conversation.
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS conversation_id uuid NULL REFERENCES public.conversations(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS notifications_recipient_conversation_idx
  ON public.notifications (recipient_id, conversation_id);

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('follow_request', 'follow_accepted', 'new_follower', 'review_like', 'post_like', 'comment', 'reply', 'message'));

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_refs_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_refs_check
  CHECK (
    (type IN ('follow_request', 'follow_accepted', 'new_follower') AND follow_id IS NOT NULL)
    OR
    (type = 'review_like' AND review_id IS NOT NULL AND title_id IS NOT NULL)
    OR
    (type = 'post_like' AND post_id IS NOT NULL)
    OR
    (type IN ('comment', 'reply') AND comment_id IS NOT NULL)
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
    )
  );
