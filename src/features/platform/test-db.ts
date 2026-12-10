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
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";

export const MIGRATION_0035 = fs.readFileSync(
  path.join(process.cwd(), "drizzle/0035_platform_v2.sql"),
  "utf-8"
);

const BASE_SCHEMA = `
CREATE TABLE profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username varchar(20) NOT NULL,
  display_name varchar(40),
  avatar_color text NOT NULL DEFAULT 'text-cyan',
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
  title_english text,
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
  status text NOT NULL DEFAULT 'accepted',
  created_at timestamptz NOT NULL DEFAULT now()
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
  directory_unlisted boolean NOT NULL DEFAULT false,
  admin_hidden_from_directory boolean NOT NULL DEFAULT false,
  like_count integer NOT NULL DEFAULT 0,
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
  lifted_at timestamptz,
  lifted_by uuid
);
CREATE TABLE posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  verdict smallint,
  body text NOT NULL,
  contains_spoilers boolean NOT NULL DEFAULT false,
  like_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE titles_verdict_summary (
  title_id uuid PRIMARY KEY REFERENCES titles(id) ON DELETE CASCADE,
  v1_count integer NOT NULL DEFAULT 0, v2_count integer NOT NULL DEFAULT 0,
  v3_count integer NOT NULL DEFAULT 0, v4_count integer NOT NULL DEFAULT 0,
  v5_count integer NOT NULL DEFAULT 0, v6_count integer NOT NULL DEFAULT 0,
  total_count integer NOT NULL DEFAULT 0
);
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

const dialect = new PgDialect();

/** Runs a drizzle `sql` object on PGlite and returns its rows. */
export async function runSql<T>(db: PGlite, query: SQL): Promise<T[]> {
  const q = dialect.sqlToQuery(query);
  const r = await db.query<T>(q.sql, q.params as unknown[]);
  return r.rows;
}

export async function rate(
  db: PGlite,
  userId: string,
  titleId: string,
  verdict: number,
  createdAt?: string
): Promise<void> {
  await db.query(
    `INSERT INTO ratings (user_id, title_id, verdict, created_at, updated_at)
     VALUES ($1, $2, $3, coalesce($4::timestamptz, now()), coalesce($4::timestamptz, now()))`,
    [userId, titleId, verdict, createdAt ?? null]
  );
}

export async function follow(
  db: PGlite,
  followerId: string,
  followingId: string,
  status = "accepted"
): Promise<void> {
  await db.query(
    `INSERT INTO follows (follower_id, following_id, status) VALUES ($1, $2, $3)`,
    [followerId, followingId, status]
  );
}
