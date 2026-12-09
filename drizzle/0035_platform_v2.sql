-- ==============================================================================
-- Kanon Light: Platform v2 (social, discovery, season hub, economy, safety)
-- Migration: 0035_platform_v2.sql
--
-- Server-only tables: Row Level Security is enabled on every new table with
-- zero policies. Client roles never read or write these tables directly; all
-- access runs through server code.
--
-- Every feature these tables back is behind the `platform_features` admin
-- setting (app_settings). Applying this file changes nothing visible until a
-- switch is turned on in /admin.
--
-- Safe to re-run: every statement is IF NOT EXISTS / DROP ... IF EXISTS.
-- Apply manually in the Supabase SQL editor. Never through a tool.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. Profile extras: onboarding, spoiler shield, trusted critic, cosmetics
--    A side table, not new profiles columns, so code that selects every
--    profiles column keeps working before and after this migration.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profile_extras (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  onboarded_at timestamptz NULL,
  spoiler_shield boolean NOT NULL DEFAULT false,
  is_trusted_critic boolean NOT NULL DEFAULT false,
  equipped_frame text NULL CONSTRAINT profile_extras_frame_check CHECK (equipped_frame IS NULL OR equipped_frame ~ '^[a-z0-9_]{2,40}$'),
  equipped_banner text NULL CONSTRAINT profile_extras_banner_check CHECK (equipped_banner IS NULL OR equipped_banner ~ '^[a-z0-9_]{2,40}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- 2. Title broadcasts: weekly airing slot for the calendar (filled by importer)
--    Side table for the same reason as profile_extras.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.title_broadcasts (
  title_id uuid PRIMARY KEY REFERENCES public.titles(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CONSTRAINT title_broadcasts_day_check CHECK (day_of_week BETWEEN 0 AND 6),
  time_local text NULL CONSTRAINT title_broadcasts_time_check CHECK (time_local IS NULL OR time_local ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  timezone text NOT NULL DEFAULT 'Asia/Tokyo' CONSTRAINT title_broadcasts_timezone_check CHECK (char_length(timezone) BETWEEN 3 AND 60),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS title_broadcasts_day_idx ON public.title_broadcasts (day_of_week, time_local);

CREATE INDEX IF NOT EXISTS titles_season_year_idx
  ON public.titles (year, season)
  WHERE is_publishable = true;

-- ------------------------------------------------------------------------------
-- 3. Episode check-ins and episode discussion threads
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.episode_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  episode integer NOT NULL CONSTRAINT episode_checkins_episode_check CHECK (episode BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT episode_checkins_user_title_episode_unique UNIQUE (user_id, title_id, episode)
);
CREATE INDEX IF NOT EXISTS episode_checkins_title_episode_idx
  ON public.episode_checkins (title_id, episode);
CREATE INDEX IF NOT EXISTS episode_checkins_user_created_idx
  ON public.episode_checkins (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.episode_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  episode integer NOT NULL CONSTRAINT episode_comments_episode_check CHECK (episode BETWEEN 1 AND 5000),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_id uuid NULL REFERENCES public.episode_comments(id) ON DELETE CASCADE,
  body text NOT NULL CONSTRAINT episode_comments_body_check CHECK (char_length(body) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS episode_comments_thread_idx
  ON public.episode_comments (title_id, episode, created_at);

-- ------------------------------------------------------------------------------
-- 4. Arena: versus polls
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.arena_polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CONSTRAINT arena_polls_kind_check CHECK (kind IN ('titles', 'text')),
  question text NOT NULL CONSTRAINT arena_polls_question_check CHECK (char_length(question) BETWEEN 3 AND 140),
  status text NOT NULL DEFAULT 'open' CONSTRAINT arena_polls_status_check CHECK (status IN ('open', 'removed')),
  is_featured boolean NOT NULL DEFAULT false,
  vote_count integer NOT NULL DEFAULT 0 CONSTRAINT arena_polls_vote_count_check CHECK (vote_count >= 0),
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT arena_polls_ends_after_start CHECK (ends_at > created_at)
);
CREATE INDEX IF NOT EXISTS arena_polls_status_created_idx
  ON public.arena_polls (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.arena_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.arena_polls(id) ON DELETE CASCADE,
  position smallint NOT NULL CONSTRAINT arena_options_position_check CHECK (position BETWEEN 1 AND 4),
  title_id uuid NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  label text NULL CONSTRAINT arena_options_label_check CHECK (label IS NULL OR char_length(label) BETWEEN 1 AND 80),
  vote_count integer NOT NULL DEFAULT 0 CONSTRAINT arena_options_vote_count_check CHECK (vote_count >= 0),
  CONSTRAINT arena_options_poll_position_unique UNIQUE (poll_id, position),
  CONSTRAINT arena_options_has_content CHECK (title_id IS NOT NULL OR label IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.arena_votes (
  poll_id uuid NOT NULL REFERENCES public.arena_polls(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  option_id uuid NOT NULL REFERENCES public.arena_options(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id, user_id)
);

-- ------------------------------------------------------------------------------
-- 5. Vibe: short-lived "watching right now" status
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vibes (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  title_id uuid NULL REFERENCES public.titles(id) ON DELETE SET NULL,
  mood text NOT NULL CONSTRAINT vibes_mood_check CHECK (mood IN ('hyped', 'cozy', 'crying', 'mindblown', 'chilling', 'bingeing')),
  note text NULL CONSTRAINT vibes_note_check CHECK (note IS NULL OR char_length(note) BETWEEN 1 AND 80),
  area_label text NULL CONSTRAINT vibes_area_label_check CHECK (area_label IS NULL OR char_length(area_label) BETWEEN 2 AND 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CONSTRAINT vibes_expiry_check CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS vibes_expires_idx ON public.vibes (expires_at DESC);

-- ------------------------------------------------------------------------------
-- 6. Clubs
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CONSTRAINT clubs_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 40),
  name text NOT NULL CONSTRAINT clubs_name_check CHECK (char_length(name) BETWEEN 3 AND 60),
  description text NOT NULL DEFAULT '' CONSTRAINT clubs_description_check CHECK (char_length(description) <= 300),
  rules jsonb NOT NULL DEFAULT '[]'::jsonb CONSTRAINT clubs_rules_check CHECK (jsonb_typeof(rules) = 'array' AND jsonb_array_length(rules) <= 10),
  topic_title_id uuid NULL REFERENCES public.titles(id) ON DELETE SET NULL,
  owner_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  member_count integer NOT NULL DEFAULT 0 CONSTRAINT clubs_member_count_check CHECK (member_count >= 0),
  post_count integer NOT NULL DEFAULT 0 CONSTRAINT clubs_post_count_check CHECK (post_count >= 0),
  admin_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS clubs_member_count_idx ON public.clubs (member_count DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.club_members (
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CONSTRAINT club_members_role_check CHECK (role IN ('owner', 'moderator', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (club_id, user_id)
);
CREATE INDEX IF NOT EXISTS club_members_user_idx ON public.club_members (user_id);

CREATE TABLE IF NOT EXISTS public.club_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title_id uuid NULL REFERENCES public.titles(id) ON DELETE SET NULL,
  body text NOT NULL CONSTRAINT club_posts_body_check CHECK (char_length(body) BETWEEN 1 AND 2000),
  is_spoiler boolean NOT NULL DEFAULT false,
  is_pinned boolean NOT NULL DEFAULT false,
  reply_count integer NOT NULL DEFAULT 0 CONSTRAINT club_posts_reply_count_check CHECK (reply_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS club_posts_club_created_idx
  ON public.club_posts (club_id, is_pinned DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.club_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.club_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CONSTRAINT club_replies_body_check CHECK (char_length(body) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS club_replies_post_created_idx
  ON public.club_replies (post_id, created_at);

-- ------------------------------------------------------------------------------
-- 7. Tier lists
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tier_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CONSTRAINT tier_lists_name_check CHECK (char_length(name) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CONSTRAINT tier_lists_description_check CHECK (char_length(description) <= 300),
  is_public boolean NOT NULL DEFAULT true,
  tiers jsonb NOT NULL CONSTRAINT tier_lists_tiers_check CHECK (jsonb_typeof(tiers) = 'array' AND jsonb_array_length(tiers) BETWEEN 2 AND 8),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tier_lists_user_idx ON public.tier_lists (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS tier_lists_public_idx ON public.tier_lists (updated_at DESC) WHERE is_public = true;

CREATE TABLE IF NOT EXISTS public.tier_list_items (
  tier_list_id uuid NOT NULL REFERENCES public.tier_lists(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  tier_key text NOT NULL CONSTRAINT tier_list_items_tier_key_check CHECK (tier_key ~ '^[a-z0-9_]{1,16}$'),
  position integer NOT NULL CONSTRAINT tier_list_items_position_check CHECK (position >= 0),
  PRIMARY KEY (tier_list_id, title_id)
);

-- ------------------------------------------------------------------------------
-- 8. Economy: append-only ledger, cached balances, cosmetic inventory
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.economy_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  currency text NOT NULL CONSTRAINT economy_ledger_currency_check CHECK (currency IN ('exp', 'coins', 'aura')),
  amount integer NOT NULL CONSTRAINT economy_ledger_amount_check CHECK (amount <> 0 AND amount BETWEEN -100000 AND 100000),
  reason text NOT NULL CONSTRAINT economy_ledger_reason_check CHECK (reason ~ '^[a-z_]{2,40}$'),
  ref_key text NOT NULL CONSTRAINT economy_ledger_ref_key_check CHECK (char_length(ref_key) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- The same event can never pay twice.
  CONSTRAINT economy_ledger_dedupe_unique UNIQUE (user_id, currency, reason, ref_key)
);
CREATE INDEX IF NOT EXISTS economy_ledger_user_created_idx
  ON public.economy_ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS economy_ledger_daily_cap_idx
  ON public.economy_ledger (user_id, reason, created_at);

CREATE TABLE IF NOT EXISTS public.economy_balances (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  exp integer NOT NULL DEFAULT 0 CONSTRAINT economy_balances_exp_check CHECK (exp >= 0),
  coins integer NOT NULL DEFAULT 0 CONSTRAINT economy_balances_coins_check CHECK (coins >= 0),
  aura integer NOT NULL DEFAULT 0 CONSTRAINT economy_balances_aura_check CHECK (aura >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_inventory (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_key text NOT NULL CONSTRAINT user_inventory_item_key_check CHECK (item_key ~ '^[a-z0-9_]{2,40}$'),
  acquired_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_key)
);

-- ------------------------------------------------------------------------------
-- 9. Trust and safety: suspension appeals, moderation audit log
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.suspension_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  suspension_id uuid NOT NULL REFERENCES public.user_suspensions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CONSTRAINT suspension_appeals_body_check CHECK (char_length(body) BETWEEN 20 AND 1000),
  status text NOT NULL DEFAULT 'pending' CONSTRAINT suspension_appeals_status_check CHECK (status IN ('pending', 'upheld', 'lifted')),
  reviewed_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- One appeal per suspension.
CREATE UNIQUE INDEX IF NOT EXISTS suspension_appeals_one_per_suspension_idx
  ON public.suspension_appeals (suspension_id);

CREATE TABLE IF NOT EXISTS public.moderation_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL CONSTRAINT moderation_audit_log_action_check CHECK (action ~ '^[a-z_]{2,60}$'),
  target_type text NOT NULL CONSTRAINT moderation_audit_log_target_type_check CHECK (char_length(target_type) BETWEEN 2 AND 40),
  target_id text NOT NULL CONSTRAINT moderation_audit_log_target_id_check CHECK (char_length(target_id) BETWEEN 1 AND 100),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS moderation_audit_log_created_idx
  ON public.moderation_audit_log (created_at DESC);

-- ------------------------------------------------------------------------------
-- 10. Notifications: club replies
--     club_post_id is deliberately NOT declared in the Drizzle notifications
--     table; code reads and writes it with explicit SQL, so deploys before
--     this migration keep working.
-- ------------------------------------------------------------------------------
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS club_post_id uuid NULL REFERENCES public.club_posts(id) ON DELETE CASCADE;

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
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
    'taste_matches',
    'club_reply'
  ));

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_refs_check;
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
    OR
    (type = 'club_reply' AND club_post_id IS NOT NULL AND actor_id IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS notifications_club_post_id_idx
  ON public.notifications (club_post_id);

-- ------------------------------------------------------------------------------
-- 11. Row Level Security: enabled, zero policies (server-only access)
-- ------------------------------------------------------------------------------
ALTER TABLE public.profile_extras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.title_broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episode_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episode_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arena_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arena_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arena_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vibes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tier_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tier_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.economy_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.economy_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suspension_appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_audit_log ENABLE ROW LEVEL SECURITY;

COMMIT;
