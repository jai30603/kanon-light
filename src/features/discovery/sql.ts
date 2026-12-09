/**
 * Raw SQL builders for Discovery and the personal home rows. Pure module:
 * no database access here, so PGlite tests run the exact same SQL.
 *
 * Every builder applies the rights gate (publishableCheck) and, where other
 * members appear, hides suspended and private accounts and two-way blocks.
 */
import { sql, type SQL } from "drizzle-orm";
import type { MediaType } from "@/lib/types";
import {
  publishableCheck,
  titleLiteColumns,
} from "@/features/platform/title-lite";

export type ChartWindow = "week" | "month" | "all";

export interface ChartQueryOptions {
  window: ChartWindow;
  type?: MediaType;
  limit: number;
  isDevMode: boolean;
  /** Minimum verdicts a title needs to chart. */
  minVotes: number;
}

/** Prior for the Bayesian chart score: C phantom votes at weight m (0..5). */
export const CHART_PRIOR_VOTES = 5;
export const CHART_PRIOR_WEIGHT = 2.5;

/**
 * Kanon Charts. Score = Bayesian mean of (verdict - 1) on 0..5, so a title
 * with two Goated votes does not outrank one with two hundred Masterpieces.
 * "week" and "month" count only verdicts given in that window.
 */
export function buildChartQuery(o: ChartQueryOptions): SQL {
  const windowCond =
    o.window === "week"
      ? sql`r.created_at >= now() - interval '7 days'`
      : o.window === "month"
        ? sql`r.created_at >= now() - interval '30 days'`
        : sql`true`;
  const typeCond = o.type ? sql`t.type = ${o.type}` : sql`true`;
  return sql`
    WITH agg AS (
      SELECT r.title_id,
             count(*)::int AS votes,
             sum(r.verdict - 1)::float AS weight_sum,
             count(*) FILTER (WHERE r.verdict >= 5)::int AS top_votes
      FROM ratings r
      JOIN profiles p ON p.id = r.user_id AND p.is_suspended = false
      WHERE ${windowCond}
      GROUP BY r.title_id
      HAVING count(*) >= ${o.minVotes}
    )
    SELECT ${titleLiteColumns("t")},
           a.votes,
           a.top_votes,
           (a.weight_sum + ${CHART_PRIOR_VOTES * CHART_PRIOR_WEIGHT}) / (a.votes + ${CHART_PRIOR_VOTES}) AS chart_weight,
           a.weight_sum / a.votes AS mean_weight
    FROM agg a
    JOIN titles t ON t.id = a.title_id
    WHERE ${publishableCheck(o.isDevMode)} AND ${typeCond}
    ORDER BY chart_weight DESC, a.votes DESC, t.id ASC
    LIMIT ${o.limit}
  `;
}

/** Visible-member filter for a profiles alias, relative to a viewer. */
function visibleMember(alias: string, viewerId: string): SQL {
  const a = sql.raw(alias);
  return sql`${a}.is_suspended = false
    AND NOT EXISTS (
      SELECT 1 FROM blocks b
      WHERE (b.blocker_id = ${viewerId}::uuid AND b.blocked_id = ${a}.id)
         OR (b.blocker_id = ${a}.id AND b.blocked_id = ${viewerId}::uuid)
    )`;
}

export interface ForYouOptions {
  limit: number;
  isDevMode: boolean;
  /** Neighbours considered (closest raters by agreement). */
  neighbours?: number;
  /** Shared titles a neighbour needs with the viewer. */
  minShared?: number;
}

/**
 * For You: titles loved (Masterpiece or Goated) by the members whose verdicts
 * agree most with the viewer's, which the viewer has not rated or tracked.
 * Agreement per shared title is 5 - |a - b| (the Taste Circle scale).
 * Only public, non-suspended, non-opted-out members count; no names leave
 * this query, only a count of recommenders per title.
 */
export function buildForYouQuery(viewerId: string, o: ForYouOptions): SQL {
  const neighbours = o.neighbours ?? 50;
  const minShared = o.minShared ?? 3;
  return sql`
    WITH mine AS (
      SELECT title_id, verdict FROM ratings WHERE user_id = ${viewerId}::uuid
    ),
    nb AS (
      SELECT r.user_id,
             (sum(5 - abs(r.verdict - m.verdict))::float / (5 * count(*))) AS agreement
      FROM ratings r
      JOIN mine m ON m.title_id = r.title_id
      JOIN profiles p ON p.id = r.user_id
      WHERE r.user_id <> ${viewerId}::uuid
        AND p.is_private = false
        AND p.taste_circle_opt_out = false
        AND ${visibleMember("p", viewerId)}
      GROUP BY r.user_id
      HAVING count(*) >= ${minShared}
      ORDER BY agreement DESC, count(*) DESC, r.user_id ASC
      LIMIT ${neighbours}
    ),
    cand AS (
      SELECT r.title_id,
             sum(nb.agreement * (r.verdict - 4))::float AS score,
             count(*)::int AS recommenders
      FROM ratings r
      JOIN nb ON nb.user_id = r.user_id
      WHERE r.verdict >= 5
        AND nb.agreement >= 0.6
        AND NOT EXISTS (SELECT 1 FROM mine m WHERE m.title_id = r.title_id)
        AND NOT EXISTS (
          SELECT 1 FROM library_entries le
          WHERE le.user_id = ${viewerId}::uuid AND le.title_id = r.title_id
        )
      GROUP BY r.title_id
    )
    SELECT ${titleLiteColumns("t")}, c.score, c.recommenders
    FROM cand c
    JOIN titles t ON t.id = c.title_id
    WHERE ${publishableCheck(o.isDevMode)}
    ORDER BY c.score DESC, c.recommenders DESC, t.source_popularity_rank ASC NULLS LAST, t.id ASC
    LIMIT ${o.limit}
  `;
}

/**
 * Genre fallback for For You: popular titles in the viewer's favourite
 * genres (genres of titles they rated Solid or better), excluding anything
 * rated, tracked or already in `excludeIds`.
 */
export function buildGenreFallbackQuery(
  viewerId: string,
  o: { limit: number; isDevMode: boolean; excludeIds: string[] }
): SQL {
  const exclude =
    o.excludeIds.length > 0
      ? sql`AND t.id NOT IN (${sql.join(
          o.excludeIds.map((id) => sql`${id}::uuid`),
          sql`, `
        )})`
      : sql``;
  return sql`
    WITH fav AS (
      SELECT tg.genre_id, count(*)::int AS n
      FROM ratings r
      JOIN title_genres tg ON tg.title_id = r.title_id
      WHERE r.user_id = ${viewerId}::uuid AND r.verdict >= 4
      GROUP BY tg.genre_id
      ORDER BY n DESC, tg.genre_id ASC
      LIMIT 3
    ),
    cand AS (
      SELECT tg.title_id, sum(f.n)::int AS affinity
      FROM title_genres tg
      JOIN fav f ON f.genre_id = tg.genre_id
      GROUP BY tg.title_id
    )
    SELECT ${titleLiteColumns("t")}, c.affinity
    FROM cand c
    JOIN titles t ON t.id = c.title_id
    WHERE ${publishableCheck(o.isDevMode)}
      AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.user_id = ${viewerId}::uuid AND r.title_id = t.id)
      AND NOT EXISTS (SELECT 1 FROM library_entries le WHERE le.user_id = ${viewerId}::uuid AND le.title_id = t.id)
      ${exclude}
    ORDER BY c.affinity DESC, t.source_popularity_rank ASC NULLS LAST, t.id ASC
    LIMIT ${o.limit}
  `;
}

/**
 * Title page: verdicts on one title from people the viewer follows
 * (accepted follows only). Respects blocks and suspensions.
 */
export function buildFollowedVerdictsQuery(
  viewerId: string,
  titleId: string,
  limit: number
): SQL {
  return sql`
    SELECT p.id AS user_id, p.username, p.display_name, p.avatar_color,
           r.verdict, r.updated_at
    FROM follows f
    JOIN profiles p ON p.id = f.following_id
    JOIN ratings r ON r.user_id = p.id AND r.title_id = ${titleId}::uuid
    WHERE f.follower_id = ${viewerId}::uuid
      AND f.status = 'accepted'
      AND ${visibleMember("p", viewerId)}
    ORDER BY r.verdict DESC, r.updated_at DESC, p.id ASC
    LIMIT ${limit}
  `;
}

/**
 * Title page: public, listed collections that contain the title, from
 * public, non-suspended owners. Most liked first.
 */
export function buildCollectionsWithTitleQuery(
  titleId: string,
  limit: number,
  viewerId: string | null
): SQL {
  const blockCond = viewerId
    ? sql`AND NOT EXISTS (
        SELECT 1 FROM blocks b
        WHERE (b.blocker_id = ${viewerId}::uuid AND b.blocked_id = p.id)
           OR (b.blocker_id = p.id AND b.blocked_id = ${viewerId}::uuid)
      )`
    : sql``;
  return sql`
    SELECT c.id, c.name, c.like_count, p.username,
           (SELECT count(*)::int FROM collection_items ci2 WHERE ci2.collection_id = c.id) AS item_count
    FROM collection_items ci
    JOIN collections c ON c.id = ci.collection_id
    JOIN profiles p ON p.id = c.user_id
    WHERE ci.title_id = ${titleId}::uuid
      AND c.is_public = true
      AND c.directory_unlisted = false
      AND c.admin_hidden_from_directory = false
      AND p.is_private = false
      AND p.is_suspended = false
      ${blockCond}
    ORDER BY c.like_count DESC, c.created_at DESC, c.id ASC
    LIMIT ${limit}
  `;
}

/** Home: the viewer's in-progress titles, most recently touched first. */
export function buildContinueQuery(
  viewerId: string,
  o: { limit: number; isDevMode: boolean }
): SQL {
  return sql`
    SELECT ${titleLiteColumns("t")}, le.progress, t.episodes, t.chapters, le.updated_at
    FROM library_entries le
    JOIN titles t ON t.id = le.title_id
    WHERE le.user_id = ${viewerId}::uuid
      AND le.status = 'watching'
      AND ${publishableCheck(o.isDevMode)}
    ORDER BY le.updated_at DESC, t.id ASC
    LIMIT ${o.limit}
  `;
}

/**
 * Home: latest verdicts from people the viewer follows. One row per verdict,
 * newest first, from the last 30 days.
 */
export function buildFreshVerdictsQuery(
  viewerId: string,
  o: { limit: number; isDevMode: boolean }
): SQL {
  return sql`
    SELECT ${titleLiteColumns("t")},
           p.id AS user_id, p.username, p.display_name, p.avatar_color,
           r.verdict, r.updated_at
    FROM follows f
    JOIN profiles p ON p.id = f.following_id
    JOIN ratings r ON r.user_id = p.id
    JOIN titles t ON t.id = r.title_id
    WHERE f.follower_id = ${viewerId}::uuid
      AND f.status = 'accepted'
      AND r.updated_at >= now() - interval '30 days'
      AND ${visibleMember("p", viewerId)}
      AND ${publishableCheck(o.isDevMode)}
    ORDER BY r.updated_at DESC, r.id ASC
    LIMIT ${o.limit}
  `;
}

/**
 * Home: titles people the viewer follows are watching or reading right now,
 * with how many of them, most shared first.
 */
export function buildFriendsWatchingQuery(
  viewerId: string,
  o: { limit: number; isDevMode: boolean }
): SQL {
  return sql`
    SELECT ${titleLiteColumns("t")},
           count(*)::int AS friends,
           max(le.updated_at) AS last_seen
    FROM follows f
    JOIN profiles p ON p.id = f.following_id
    JOIN library_entries le ON le.user_id = p.id AND le.status = 'watching'
    JOIN titles t ON t.id = le.title_id
    WHERE f.follower_id = ${viewerId}::uuid
      AND f.status = 'accepted'
      AND ${visibleMember("p", viewerId)}
      AND ${publishableCheck(o.isDevMode)}
    GROUP BY t.id
    ORDER BY friends DESC, last_seen DESC, t.id ASC
    LIMIT ${o.limit}
  `;
}

/** Profile: the user's verdict counts per tier (1..6). */
export function buildVerdictBreakdownQuery(
  userId: string,
  isDevMode: boolean
): SQL {
  return sql`
    SELECT r.verdict, count(*)::int AS n
    FROM ratings r
    JOIN titles t ON t.id = r.title_id
    WHERE r.user_id = ${userId}::uuid AND ${publishableCheck(isDevMode)}
    GROUP BY r.verdict
    ORDER BY r.verdict DESC
  `;
}

/** Profile "Right now": what the user is currently watching or reading. */
export function buildRightNowQuery(
  userId: string,
  o: { limit: number; isDevMode: boolean }
): SQL {
  return sql`
    SELECT ${titleLiteColumns("t")}, le.progress, t.episodes, t.chapters
    FROM library_entries le
    JOIN titles t ON t.id = le.title_id
    WHERE le.user_id = ${userId}::uuid
      AND le.status = 'watching'
      AND ${publishableCheck(o.isDevMode)}
    ORDER BY le.updated_at DESC, t.id ASC
    LIMIT ${o.limit}
  `;
}
