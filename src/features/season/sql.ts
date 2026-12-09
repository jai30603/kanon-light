/**
 * Raw SQL for the season hub, airing schedule, episode check-ins and
 * episode threads. Pure module so PGlite tests run the same SQL.
 */
import { sql, type SQL } from "drizzle-orm";
import {
  publishableCheck,
  titleLiteColumns,
} from "@/features/platform/title-lite";

export type SeasonName = "winter" | "spring" | "summer" | "fall";

/** Anime of one season, most popular first, with the viewer's list status. */
export function buildSeasonTitlesQuery(o: {
  season: SeasonName;
  year: number;
  limit: number;
  isDevMode: boolean;
  viewerId: string | null;
}): SQL {
  const viewerStatus = o.viewerId
    ? sql`(SELECT le.status FROM library_entries le WHERE le.user_id = ${o.viewerId}::uuid AND le.title_id = t.id)`
    : sql`NULL::text`;
  return sql`
    SELECT ${titleLiteColumns("t")}, t.status AS airing_status, t.episodes,
           coalesce(s.total_count, 0)::int AS verdicts,
           ${viewerStatus} AS viewer_status,
           b.day_of_week, b.time_local, b.timezone
    FROM titles t
    LEFT JOIN titles_verdict_summary s ON s.title_id = t.id
    LEFT JOIN title_broadcasts b ON b.title_id = t.id
    WHERE t.type = 'anime'
      AND lower(t.season) = ${o.season}
      AND t.year = ${o.year}
      AND ${publishableCheck(o.isDevMode)}
    ORDER BY t.source_popularity_rank ASC NULLS LAST, t.id ASC
    LIMIT ${o.limit}
  `;
}

/** Every currently airing anime with a known weekly slot. */
export function buildAiringScheduleQuery(o: {
  isDevMode: boolean;
  viewerId: string | null;
  limit: number;
}): SQL {
  const viewerStatus = o.viewerId
    ? sql`(SELECT le.status FROM library_entries le WHERE le.user_id = ${o.viewerId}::uuid AND le.title_id = t.id)`
    : sql`NULL::text`;
  return sql`
    SELECT ${titleLiteColumns("t")}, t.episodes,
           b.day_of_week, b.time_local, b.timezone,
           ${viewerStatus} AS viewer_status
    FROM title_broadcasts b
    JOIN titles t ON t.id = b.title_id
    WHERE t.type = 'anime'
      AND t.status = 'ongoing'
      AND ${publishableCheck(o.isDevMode)}
    ORDER BY b.day_of_week ASC, b.time_local ASC NULLS LAST, t.source_popularity_rank ASC NULLS LAST, t.id ASC
    LIMIT ${o.limit}
  `;
}

/**
 * Per-episode check-in and comment counts for one title, plus whether the
 * viewer checked in. Only episodes with any activity are returned.
 */
export function buildEpisodeStatsQuery(
  titleId: string,
  viewerId: string | null
): SQL {
  const mine = viewerId
    ? sql`bool_or(c.user_id = ${viewerId}::uuid)`
    : sql`false`;
  return sql`
    WITH checks AS (
      SELECT c.episode, count(*)::int AS checkins, ${mine} AS viewer_checked
      FROM episode_checkins c
      JOIN profiles p ON p.id = c.user_id AND p.is_suspended = false
      WHERE c.title_id = ${titleId}::uuid
      GROUP BY c.episode
    ),
    talk AS (
      SELECT ec.episode, count(*)::int AS comments
      FROM episode_comments ec
      JOIN profiles p ON p.id = ec.user_id AND p.is_suspended = false
      WHERE ec.title_id = ${titleId}::uuid
      GROUP BY ec.episode
    )
    SELECT coalesce(checks.episode, talk.episode) AS episode,
           coalesce(checks.checkins, 0) AS checkins,
           coalesce(checks.viewer_checked, false) AS viewer_checked,
           coalesce(talk.comments, 0) AS comments
    FROM checks FULL OUTER JOIN talk ON talk.episode = checks.episode
    ORDER BY episode ASC
  `;
}

/**
 * One episode thread, oldest first. Suspended authors are hidden; comments
 * by members in a two-way block with the viewer are hidden.
 */
export function buildEpisodeThreadQuery(
  titleId: string,
  episode: number,
  viewerId: string | null,
  limit: number
): SQL {
  const blockCond = viewerId
    ? sql`AND NOT EXISTS (
        SELECT 1 FROM blocks b
        WHERE (b.blocker_id = ${viewerId}::uuid AND b.blocked_id = p.id)
           OR (b.blocker_id = p.id AND b.blocked_id = ${viewerId}::uuid)
      )`
    : sql``;
  return sql`
    SELECT ec.id, ec.parent_id, ec.body, ec.created_at,
           p.id AS user_id, p.username, p.display_name, p.avatar_color
    FROM episode_comments ec
    JOIN profiles p ON p.id = ec.user_id
    WHERE ec.title_id = ${titleId}::uuid
      AND ec.episode = ${episode}
      AND p.is_suspended = false
      ${blockCond}
    ORDER BY ec.created_at ASC, ec.id ASC
    LIMIT ${limit}
  `;
}
