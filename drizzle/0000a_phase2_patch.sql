-- ==============================================================================
-- Kanon Light Phase 2 Patch: Robust handle_new_user() Trigger
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_raw_username text;
  v_clean_username text;
  v_display_name text;
  v_avatar_color text;
  v_fallback_username text;
BEGIN
  v_raw_username := lower(trim(COALESCE(NEW.raw_user_meta_data->>'username', '')));
  v_display_name := trim(COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'username', ''));
  v_avatar_color := COALESCE(NEW.raw_user_meta_data->>'avatar_color', 'text-primary');

  -- Ensure fallback display name is not empty
  IF v_display_name = '' THEN
    v_display_name := 'Fan';
  END IF;

  -- Generate deterministic fallback username from user uuid
  v_fallback_username := 'user_' || substr(replace(NEW.id::text, '-', ''), 1, 8);

  -- Validate format and check reserved usernames
  IF v_raw_username = '' OR v_raw_username !~ '^[a-z0-9_]{3,20}$' OR v_raw_username IN (
    'admin', 'root', 'support', 'kanon', 'kanonlight',
    'moderator', 'settings', 'login', 'signup', 'api',
    'help', 'null', 'undefined'
  ) THEN
    v_clean_username := v_fallback_username;
  ELSE
    v_clean_username := v_raw_username;
  END IF;

  -- Attempt insert; on unique violation retry once with generated fallback username
  BEGIN
    INSERT INTO public.profiles (id, username, display_name, avatar_color, is_private)
    VALUES (NEW.id, v_clean_username, v_display_name, v_avatar_color, false)
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION
    WHEN unique_violation THEN
      v_clean_username := v_fallback_username;
      INSERT INTO public.profiles (id, username, display_name, avatar_color, is_private)
      VALUES (NEW.id, v_clean_username, v_display_name, v_avatar_color, false)
      ON CONFLICT (id) DO NOTHING;
  END;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
