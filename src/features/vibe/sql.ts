/**
 * Raw SQL for Kanongram Vibe (short-lived "watching right now" status).
 * Pure module so PGlite tests run the same SQL as production.
 */
import { sql, type SQL } from "drizzle-orm";
import {
  publishableCheck,
  titleLiteColumns,
} from "@/features/platform/title-lite";
import {
  notBlockedWith,
  profileVisibleTo,
} from "@/features/platform/visibility";

/**
 * Active vibes the viewer may see: the viewer's own first, then people the
 * viewer follows, then everyone else, newest first. A title that is not
 * publishable is dropped from the vibe (the vibe itself stays).
 */
export function buildActiveVibesQuery(o: {
  viewerId: string | null;
  isDevMode: boolean;
  limit: number;
  mood?: string | null;
}): SQL {
  const followsFirst = o.viewerId
    ? sql`CASE WHEN v.user_id = ${o.viewerId}::uuid THEN 0
               WHEN EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ${o.viewerId}::uuid AND f.following_id = v.user_id AND f.status = 'accepted') THEN 1
               ELSE 2 END`
    : sql`2`;
  const moodFilter = o.mood ? sql`AND v.mood = ${o.mood}` : sql``;
  return sql`
    SELECT v.user_id, v.mood, v.note, v.area_label, v.created_at, v.expires_at,
           p.username, p.display_name, p.avatar_color,
           ${followsFirst} AS closeness,
           CASE WHEN t.id IS NOT NULL AND ${publishableCheck(o.isDevMode)} THEN t.id END AS title_id,
           t.slug, coalesce(t.title_english, t.title) AS display_title, t.type, t.year, t.format, t.cover_source_url
    FROM vibes v
    JOIN profiles p ON p.id = v.user_id
    LEFT JOIN titles t ON t.id = v.title_id
    WHERE v.expires_at > now()
      AND p.is_suspended = false
      AND ${profileVisibleTo(o.viewerId, "p")}
      AND ${notBlockedWith(o.viewerId, sql`v.user_id`)}
      ${moodFilter}
    ORDER BY closeness ASC, v.created_at DESC, v.user_id ASC
    LIMIT ${o.limit}
  `;
}

/** Titles with the most active vibes from public, active profiles. */
export function buildVibeTitlesQuery(o: {
  isDevMode: boolean;
  limit: number;
}): SQL {
  return sql`
    SELECT ${titleLiteColumns("t")}, count(*)::int AS vibing
    FROM vibes v
    JOIN profiles p ON p.id = v.user_id AND p.is_suspended = false AND p.is_private = false
    JOIN titles t ON t.id = v.title_id
    WHERE v.expires_at > now() AND ${publishableCheck(o.isDevMode)}
    GROUP BY t.id
    ORDER BY vibing DESC, t.source_popularity_rank ASC NULLS LAST, t.id ASC
    LIMIT ${o.limit}
  `;
}

/** Active vibe count per mood from public, active profiles. */
export function buildMoodCountsQuery(): SQL {
  return sql`
    SELECT v.mood, count(*)::int AS n
    FROM vibes v
    JOIN profiles p ON p.id = v.user_id AND p.is_suspended = false AND p.is_private = false
    WHERE v.expires_at > now()
    GROUP BY v.mood
  `;
}
