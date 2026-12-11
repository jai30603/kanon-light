/**
 * Raw SQL builders for "Interested" fire votes (drizzle/0038_title_interests.sql).
 * Pure module: no database access, so PGlite tests run the exact same SQL.
 */
import { sql, type SQL } from "drizzle-orm";
import { publishableCheck } from "@/features/platform/title-lite";

/** Fires only count on titles that haven't come out yet. */
export const INTEREST_STATUS = "upcoming";

/** Days counted as "this week" for the ranking. */
export const INTEREST_WINDOW_DAYS = 7;

/**
 * Adds the member's fire when absent, removes it when present, in one
 * statement. Only works on visible upcoming titles. Returns whether the
 * member is now interested and the title's new total.
 */
export function buildToggleInterestQuery(o: {
  userId: string;
  titleId: string;
  isDevMode: boolean;
}): SQL {
  return sql`
    WITH target AS (
      SELECT t.id FROM titles t
      WHERE t.id = ${o.titleId}
        AND t.status = ${INTEREST_STATUS}
        AND ${publishableCheck(o.isDevMode)}
    ),
    removed AS (
      DELETE FROM title_interests i
      USING target
      WHERE i.user_id = ${o.userId} AND i.title_id = target.id
      RETURNING i.title_id
    ),
    added AS (
      INSERT INTO title_interests (user_id, title_id)
      SELECT ${o.userId}, target.id FROM target
      WHERE NOT EXISTS (SELECT 1 FROM removed)
      ON CONFLICT DO NOTHING
      RETURNING title_id
    )
    SELECT
      EXISTS (SELECT 1 FROM target) AS found,
      EXISTS (SELECT 1 FROM added) AS interested,
      (
        SELECT count(*)::int FROM title_interests i
        JOIN profiles p ON p.id = i.user_id AND p.is_suspended = false
        WHERE i.title_id = ${o.titleId}
      )
      + (SELECT count(*)::int FROM added)
      - (SELECT count(*)::int FROM removed) AS total`;
}

/**
 * Most interested upcoming titles: fires added this week first, then all
 * fires, then source popularity. Suspended members' fires don't count.
 */
export function buildMostFiredIdsQuery(o: {
  limit: number;
  isDevMode: boolean;
  days?: number;
}): SQL {
  const days = Math.max(1, Math.floor(o.days ?? INTEREST_WINDOW_DAYS));
  return sql`
    SELECT i.title_id,
      count(*)::int AS total,
      count(*) FILTER (
        WHERE i.created_at > now() - make_interval(days => ${days}::int)
      )::int AS recent
    FROM title_interests i
    JOIN profiles p ON p.id = i.user_id AND p.is_suspended = false
    JOIN titles t ON t.id = i.title_id
    WHERE t.status = ${INTEREST_STATUS} AND ${publishableCheck(o.isDevMode)}
    GROUP BY i.title_id, t.source_popularity_rank
    ORDER BY recent DESC, total DESC,
      NULLIF(t.source_popularity_rank, 0) ASC NULLS LAST, i.title_id
    LIMIT ${Math.min(Math.max(1, Math.floor(o.limit)), 48)}`;
}

/** Fire totals for a set of titles, plus whether the viewer fired each. */
export function buildInterestCountsQuery(o: {
  titleIds: string[];
  viewerId: string | null;
}): SQL {
  const ids = o.titleIds.length
    ? sql.join(
        o.titleIds.map((id) => sql`${id}::uuid`),
        sql`, `
      )
    : sql`NULL::uuid`;
  return sql`
    SELECT i.title_id,
      count(*)::int AS total,
      bool_or(i.user_id = ${o.viewerId}::uuid) AS mine
    FROM title_interests i
    JOIN profiles p ON p.id = i.user_id AND p.is_suspended = false
    WHERE i.title_id IN (${ids})
    GROUP BY i.title_id`;
}
