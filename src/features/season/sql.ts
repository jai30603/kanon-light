/**
 * Raw SQL for the season hub, airing schedule, episode check-ins and
 * episode threads. Pure module so PGlite tests run the same SQL.
 */
import { sql, type SQL } from "drizzle-orm";
import {
  publishableCheck,
  titleLiteColumns,
} from "@/features/platform/title-lite";
import { PROMO_FORMATS } from "@/features/catalog/views-sql";
import { RECOMMEND_MIN_VERDICTS } from "@/features/catalog/recommend-sql";

export type SeasonName = "winter" | "spring" | "summer" | "fall";

/** Popularity (0 means "not ranked"), genres and the 0-10 community score. */
const showFacts = sql`
  NULLIF(t.source_popularity_rank, 0) AS popularity,
  (SELECT coalesce(json_agg(g.name ORDER BY g.name), '[]'::json)
     FROM title_genres tg JOIN genres g ON g.id = tg.genre_id
     WHERE tg.title_id = t.id) AS genres,
  CASE WHEN coalesce(s.total_count, 0) >= ${RECOMMEND_MIN_VERDICTS}
    THEN round(((s.v2_count + 2 * s.v3_count + 3 * s.v4_count + 4 * s.v5_count + 5 * s.v6_count)::numeric
      / (5 * s.total_count)) * 100) / 10
  END::float AS score`;

/**
 * Anime of one season, most popular first, with the viewer's list status.
 * Music videos, PVs and ads are left out.
 */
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
           ${showFacts},
           ${viewerStatus} AS viewer_status,
           b.day_of_week, b.time_local, b.timezone
    FROM titles t
    LEFT JOIN titles_verdict_summary s ON s.title_id = t.id
    LEFT JOIN title_broadcasts b ON b.title_id = t.id
    WHERE t.type = 'anime'
      AND lower(t.season) = ${o.season}
      AND t.year = ${o.year}
      AND coalesce(lower(t.format), '') NOT IN (${sql.join(
        PROMO_FORMATS.map((f) => sql`${f}`),
        sql`, `
      )})
      AND ${publishableCheck(o.isDevMode)}
    ORDER BY NULLIF(t.source_popularity_rank, 0) ASC NULLS LAST, t.id ASC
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
    SELECT ${titleLiteColumns("t")}, t.episodes, ${showFacts},
           b.day_of_week, b.time_local, b.timezone,
           ${viewerStatus} AS viewer_status
    FROM title_broadcasts b
    JOIN titles t ON t.id = b.title_id
    LEFT JOIN titles_verdict_summary s ON s.title_id = t.id
    WHERE t.type = 'anime'
      AND t.status = 'ongoing'
      AND ${publishableCheck(o.isDevMode)}
    ORDER BY b.day_of_week ASC, b.time_local ASC NULLS LAST, NULLIF(t.source_popularity_rank, 0) ASC NULLS LAST, t.id ASC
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
