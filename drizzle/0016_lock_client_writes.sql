-- ==============================================================================
-- Kanon Light Migration 0016: Lock Client Write Policies
-- ==============================================================================
--
-- RATIONALE & ARCHITECTURE:
-- In Kanon Light, all database mutations (inserts, updates, deletes) are performed
-- strictly through validated Next.js Server Actions connecting via the direct
-- backend database connection pool (Drizzle ORM), which operates with full privileges.
--
-- Exposing INSERT, UPDATE, DELETE, or ALL policies to client roles ('anon',
-- 'authenticated') created unnecessary security surfaces (e.g. self-updating
-- profiles.role / profiles.is_suspended, manipulating follows status, updating
-- counters, or tampering with conversation participants).
--
-- This migration idempotently drops every client-write policy across all public tables,
-- permanently locking client-side writes. All SELECT policies remain intact so
-- queries and Supabase Realtime subscriptions function normally.
--
-- ==============================================================================
-- DROPPED POLICIES AUDIT LIST (29 active write policies across 15 tables, plus 2 legacy checks):
-- ==============================================================================
-- 1.  public.profiles:
--     - "Users can update their own profile" (UPDATE)
-- 2.  public.ratings:
--     - "Users can insert own ratings" (INSERT)
--     - "Users can update own ratings" (UPDATE)
--     - "Users can delete own ratings" (DELETE)
-- 3.  public.library_entries:
--     - "Users can insert own library entries" (INSERT)
--     - "Users can update own library entries" (UPDATE)
--     - "Users can delete own library entries" (DELETE)
-- 4.  public.reviews:
--     - "Users can insert own reviews" (INSERT)
--     - "Users can update own reviews" (UPDATE)
--     - "Users can delete own reviews" (DELETE)
-- 5.  public.review_likes:
--     - "Users can insert own review likes" (INSERT)
--     - "Users can delete own review likes" (DELETE)
-- 6.  public.follows:
--     - "Followers can insert follow requests" (INSERT)
--     - "Involved parties can update follow status" (UPDATE)
--     - "Involved parties can delete follows" (DELETE)
--     - "Users can manage own follow requests" (ALL, legacy check)
-- 7.  public.collections:
--     - "Users can insert own collections" (INSERT)
--     - "Users can update own collections" (UPDATE)
--     - "Users can delete own collections" (DELETE)
-- 8.  public.collection_items:
--     - "Collection items editable by collection owner" (ALL)
-- 9.  public.posts:
--     - "Users can delete own posts" (DELETE)
--     - "Users can delete own posts or group owner moderation" (DELETE, legacy check)
-- 10. public.post_likes:
--     - "Users can insert own post likes" (INSERT)
--     - "Users can delete own post likes" (DELETE)
-- 11. public.notifications:
--     - "Notifications updateable by recipient" (UPDATE)
-- 12. public.blocks:
--     - "Users can create their own blocks" (INSERT)
--     - "Users can delete their own blocks" (DELETE)
-- 13. public.conversation_participants:
--     - "Users can update their own participant row" (UPDATE)
-- 14. public.news_items:
--     - "Authenticated users can submit news" (INSERT)
-- 15. public.reports:
--     - "Authenticated users can submit reports" (INSERT)
--     - "Admins can update reports" (UPDATE)
-- ==============================================================================

-- 1. PROFILES
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- 2. RATINGS
DROP POLICY IF EXISTS "Users can insert own ratings" ON public.ratings;
DROP POLICY IF EXISTS "Users can update own ratings" ON public.ratings;
DROP POLICY IF EXISTS "Users can delete own ratings" ON public.ratings;

-- 3. LIBRARY ENTRIES
DROP POLICY IF EXISTS "Users can insert own library entries" ON public.library_entries;
DROP POLICY IF EXISTS "Users can update own library entries" ON public.library_entries;
DROP POLICY IF EXISTS "Users can delete own library entries" ON public.library_entries;

-- 4. REVIEWS
DROP POLICY IF EXISTS "Users can insert own reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can update own reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;

-- 5. REVIEW LIKES
DROP POLICY IF EXISTS "Users can insert own review likes" ON public.review_likes;
DROP POLICY IF EXISTS "Users can delete own review likes" ON public.review_likes;

-- 6. FOLLOWS
DROP POLICY IF EXISTS "Followers can insert follow requests" ON public.follows;
DROP POLICY IF EXISTS "Involved parties can update follow status" ON public.follows;
DROP POLICY IF EXISTS "Involved parties can delete follows" ON public.follows;
DROP POLICY IF EXISTS "Users can manage own follow requests" ON public.follows;

-- 7. COLLECTIONS
DROP POLICY IF EXISTS "Users can insert own collections" ON public.collections;
DROP POLICY IF EXISTS "Users can update own collections" ON public.collections;
DROP POLICY IF EXISTS "Users can delete own collections" ON public.collections;

-- 8. COLLECTION ITEMS
DROP POLICY IF EXISTS "Collection items editable by collection owner" ON public.collection_items;

-- 9. POSTS
DROP POLICY IF EXISTS "Users can delete own posts" ON public.posts;
DROP POLICY IF EXISTS "Users can delete own posts or group owner moderation" ON public.posts;

-- 10. POST LIKES
DROP POLICY IF EXISTS "Users can insert own post likes" ON public.post_likes;
DROP POLICY IF EXISTS "Users can delete own post likes" ON public.post_likes;

-- 11. NOTIFICATIONS
DROP POLICY IF EXISTS "Notifications updateable by recipient" ON public.notifications;

-- 12. BLOCKS
DROP POLICY IF EXISTS "Users can create their own blocks" ON public.blocks;
DROP POLICY IF EXISTS "Users can delete their own blocks" ON public.blocks;

-- 13. CONVERSATION PARTICIPANTS
DROP POLICY IF EXISTS "Users can update their own participant row" ON public.conversation_participants;

-- 14. NEWS ITEMS
DROP POLICY IF EXISTS "Authenticated users can submit news" ON public.news_items;

-- 15. REPORTS
DROP POLICY IF EXISTS "Authenticated users can submit reports" ON public.reports;
DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;
