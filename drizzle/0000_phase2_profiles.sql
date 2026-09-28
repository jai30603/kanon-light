-- ==============================================================================
-- Kanon Light Phase 2: Profiles, Auth Trigger, RLS Policies, Rate Limiting
-- ==============================================================================

-- 1. Create rate_limits table for Postgres-backed rate limiting
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  count integer NOT NULL DEFAULT 1,
  last_request timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

-- Index on expires_at for efficient cleanup
CREATE INDEX IF NOT EXISTS rate_limits_expires_at_idx ON public.rate_limits (expires_at);

-- Enable RLS on rate_limits with NO policies (direct server/service-role only, denying all client-side access)
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- 2. Create profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username varchar(20) NOT NULL,
  display_name varchar(40),
  bio varchar(200),
  avatar_color text NOT NULL DEFAULT 'text-primary',
  is_private boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Unique case-insensitive index on username
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx ON public.profiles (lower(username));

-- CHECK constraint: username format (3-20 chars, lowercase letters, numbers, underscore)
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS username_format_check;
ALTER TABLE public.profiles ADD CONSTRAINT username_format_check
  CHECK (username ~ '^[a-z0-9_]{3,20}$' AND username = lower(username));

-- CHECK constraint: reserved usernames
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS username_reserved_check;
ALTER TABLE public.profiles ADD CONSTRAINT username_reserved_check
  CHECK (username NOT IN (
    'admin', 'root', 'support', 'kanon', 'kanonlight',
    'moderator', 'settings', 'login', 'signup', 'api',
    'help', 'null', 'undefined'
  ));

-- 3. Automatic updated_at trigger for profiles
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS profiles_updated_at_trigger ON public.profiles;
CREATE TRIGGER profiles_updated_at_trigger
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4. Automatic profile creation trigger on auth.users insert
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_raw_username text;
  v_clean_username text;
  v_display_name text;
  v_avatar_color text;
  v_collision_count integer;
BEGIN
  v_raw_username := lower(trim(COALESCE(NEW.raw_user_meta_data->>'username', '')));
  v_display_name := trim(COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'username', ''));
  v_avatar_color := COALESCE(NEW.raw_user_meta_data->>'avatar_color', 'text-primary');

  -- Ensure fallback display name is not empty
  IF v_display_name = '' THEN
    v_display_name := 'Fan';
  END IF;

  -- Validate and clean username
  IF v_raw_username = '' OR v_raw_username !~ '^[a-z0-9_]{3,20}$' OR v_raw_username IN (
    'admin', 'root', 'support', 'kanon', 'kanonlight',
    'moderator', 'settings', 'login', 'signup', 'api',
    'help', 'null', 'undefined'
  ) THEN
    -- Fallback to generated safe username: user_ + 8 random chars from uuid
    v_clean_username := 'user_' || substr(replace(NEW.id::text, '-', ''), 1, 8);
  ELSE
    v_clean_username := v_raw_username;
  END IF;

  -- Resolve collision if username exists
  SELECT count(*) INTO v_collision_count FROM public.profiles WHERE lower(username) = v_clean_username;
  IF v_collision_count > 0 THEN
    v_clean_username := substr(v_clean_username, 1, 11) || '_' || substr(replace(NEW.id::text, '-', ''), 1, 8);
  END IF;

  -- Insert profile row
  INSERT INTO public.profiles (id, username, display_name, avatar_color, is_private)
  VALUES (NEW.id, v_clean_username, v_display_name, v_avatar_color, false)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Safeguard: never block auth.users creation if profile insertion encounters an issue
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 5. Row Level Security (RLS) for profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- Policy 1: Non-private profiles are viewable by anyone; private profiles only by the owner
CREATE POLICY "Public profiles are viewable by everyone"
  ON public.profiles
  FOR SELECT
  USING (
    is_private = false OR (auth.uid() = id)
  );

-- Policy 2: Users can update only their own profile
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Note: No client-side INSERT or DELETE policies on profiles.
-- INSERT is handled by the security definer trigger on auth.users.
-- DELETE is handled by ON DELETE CASCADE when the auth user is deleted via the Admin API.
