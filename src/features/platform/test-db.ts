/**
 * Test-only helper: an in-memory PGlite database with hand-built mirror
 * tables for the parts of the live schema that Platform v2 touches, plus the
 * real 0035_platform_v2.sql migration applied on top.
 *
 * Imported only by *.test.ts files. Never import this from app code.
 */
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

export const MIGRATION_0035 = fs.readFileSync(
  path.join(process.cwd(), "drizzle/0035_platform_v2.sql"),
  "utf-8"
);

const BASE_SCHEMA = `
CREATE TABLE profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username varchar(20) NOT NULL,
  display_name varchar(40),
  avatar_color text NOT NULL DEFAULT 'text-primary',
  is_private boolean NOT NULL DEFAULT false,
  is_suspended boolean NOT NULL DEFAULT false,
  role text NOT NULL DEFAULT 'user',
  taste_circle_opt_out boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE titles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  type text NOT NULL DEFAULT 'anime',
  title text NOT NULL,
  year integer,
  season text,
  format text,
  status text NOT NULL DEFAULT 'finished',
  episodes integer,
  chapters integer,
  cover_source_url text,
  source_popularity_rank integer,
  is_publishable boolean NOT NULL DEFAULT true
);
CREATE TABLE genres (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE, name text NOT NULL);
CREATE TABLE title_genres (title_id uuid REFERENCES titles(id) ON DELETE CASCADE, genre_id uuid REFERENCES genres(id) ON DELETE CASCADE, PRIMARY KEY (title_id, genre_id));
CREATE TABLE ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  verdict smallint NOT NULL CHECK (verdict BETWEEN 1 AND 6),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, title_id)
);
CREATE TABLE library_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  status text NOT NULL,
  progress integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, title_id)
);
CREATE TABLE follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'accepted'
);
CREATE TABLE blocks (
  blocker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (blocker_id, blocked_id)
);
CREATE TABLE collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE collection_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0
);
CREATE TABLE user_suspensions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reason text NOT NULL,
  suspended_at timestamptz NOT NULL DEFAULT now(),
  lifted_at timestamptz
);
CREATE TABLE posts (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  follow_id uuid, review_id uuid, title_id uuid, comment_id uuid,
  post_id uuid, conversation_id uuid, collection_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
`;

/** Wrap BASE_SCHEMA tables into the public schema PGlite uses by default. */
export async function createPlatformDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(BASE_SCHEMA);
  await db.exec(MIGRATION_0035);
  return db;
}

export async function insertProfile(
  db: PGlite,
  username: string,
  extra: Partial<{ is_private: boolean; is_suspended: boolean }> = {}
): Promise<string> {
  const r = await db.query<{ id: string }>(
    `INSERT INTO profiles (username, is_private, is_suspended) VALUES ($1, $2, $3) RETURNING id`,
    [username, extra.is_private ?? false, extra.is_suspended ?? false]
  );
  return r.rows[0].id;
}

export async function insertTitle(
  db: PGlite,
  slug: string,
  extra: Partial<{
    year: number;
    season: string;
    status: string;
    episodes: number;
    is_publishable: boolean;
    popularity: number;
    type: string;
  }> = {}
): Promise<string> {
  const r = await db.query<{ id: string }>(
    `INSERT INTO titles (slug, title, year, season, status, episodes, is_publishable, source_popularity_rank, type)
     VALUES ($1, $1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [
      slug,
      extra.year ?? 2024,
      extra.season ?? null,
      extra.status ?? "finished",
      extra.episodes ?? 12,
      extra.is_publishable ?? true,
      extra.popularity ?? null,
      extra.type ?? "anime",
    ]
  );
  return r.rows[0].id;
}
