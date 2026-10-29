-- Migration: 0024_avatar_color_default.sql
-- Description: Ensure profiles.avatar_color default is 'text-primary' and migrate legacy 'text-brand-orange' rows

ALTER TABLE public.profiles ALTER COLUMN avatar_color SET DEFAULT 'text-primary';

UPDATE public.profiles
SET avatar_color = 'text-primary'
WHERE avatar_color = 'text-brand-orange';
