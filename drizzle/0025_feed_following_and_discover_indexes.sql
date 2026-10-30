-- 0025_feed_following_and_discover_indexes.sql
-- Optimizes keyset cursor pagination for Kanongram Following and Discover tabs.
--
-- 1. posts_user_created_at_id_idx:
--    Supports Following tab keyset ordering (created_at DESC, id DESC) across an author set:
--    posts.user_id IN (SELECT following_id FROM follows WHERE follower_id = $1 AND status='accepted' UNION SELECT $1)
--
-- 2. posts_created_at_id_idx:
--    Supports Discover tab pure newest-first keyset pagination (created_at DESC, id DESC) without sorting overhead.

CREATE INDEX IF NOT EXISTS posts_user_created_at_id_idx ON public.posts (user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS posts_created_at_id_idx ON public.posts (created_at DESC, id DESC);

