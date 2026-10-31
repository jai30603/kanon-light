-- ==============================================================================
-- Kanon Light Migration 0028 (Draft): Harden Security Definer Functions
-- ==============================================================================
-- Uses ALTER FUNCTION to attach SET search_path = public without restating
-- or recreating the function body of public.handle_new_user().

ALTER FUNCTION public.handle_new_user() SET search_path = public;
