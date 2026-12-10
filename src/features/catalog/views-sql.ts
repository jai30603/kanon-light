/**
 * Raw SQL builders for title page views and view-based Trending.
 * Pure module: no database access, so PGlite tests run the exact same SQL.
 * Table: public.title_views_daily (drizzle/0037_title_views.sql).
 */
import { sql, type SQL } from "drizzle-orm";
import type { MediaType } from "@/lib/types";
import { publishableCheck } from "@/features/platform/title-lite";

/** Trending looks at this many days of views, today included. */
export const TRENDING_WINDOW_DAYS = 7;

/**
 * Adds one view for today (UTC) to a title. Writes nothing for an unknown or
 * unpublishable title, so pings cannot create rows for hidden titles.
 */
export function buildRecordTitleViewQuery(o: {
  titleId: string;
  isDevMode: boolean;
}): SQL {
  return sql`
    INSERT INTO title_views_daily (title_id, day, views)
    SELECT t.id, (now() AT TIME ZONE 'utc')::date, 1
    FROM titles t
    WHERE t.id = ${o.titleId} AND ${publishableCheck(o.isDevMode)}
    ON CONFLICT (title_id, day)
    DO UPDATE SET views = title_views_daily.views + 1
    RETURNING views`;
}

/**
 * Source formats that are promos, not shows or books: music videos, PVs and
 * commercials. Home rows leave them out so New releases shows real titles.
 */
export const PROMO_FORMATS = ["music", "pv", "cm"] as const;

export interface CatalogFilterOptions {
  types?: MediaType[];
  /** Leave out these formats (lowercase, compared case-insensitively). */
  excludeFormats?: readonly string[];
  statuses?: string[];
  excludeStatuses?: string[];
  isDevMode: boolean;
}

function inList(column: SQL, values: string[]): SQL {
  return sql`${column} IN (${sql.join(
    values.map((x) => sql`${x}`),
    sql`, `
  )})`;
}

/** Rights gate plus type and status filters on a `titles t` alias. */
function catalogFilterConds(o: CatalogFilterOptions): SQL[] {
  const conds: SQL[] = [publishableCheck(o.isDevMode)];
  if (o.types?.length) conds.push(inList(sql`t.type`, o.types));
  if (o.statuses?.length) conds.push(inList(sql`t.status`, o.statuses));
  if (o.excludeStatuses?.length) {
    conds.push(sql`NOT (${inList(sql`t.status`, o.excludeStatuses)})`);
  }
  if (o.excludeFormats?.length) {
    conds.push(
      sql`coalesce(lower(t.format), '') NOT IN (${sql.join(
        o.excludeFormats.map((x) => sql`${x}`),
        sql`, `
      )})`
    );
  }
  return conds;
}

function clampLimit(limit: number): number {
  return Math.min(Math.max(1, Math.floor(limit)), 48);
}

export interface TrendingIdsOptions extends CatalogFilterOptions {
  limit: number;
  days?: number;
}

/** A favourite or rating says more than a page view, so it counts more. */
export const TRENDING_WEIGHTS = { view: 1, favorite: 5, rating: 3 } as const;

/**
 * Trending score per title over the window: page views + favourites added +
 * ratings given or changed, weighted by TRENDING_WEIGHTS. Favourites and
 * ratings from suspended members are left out. Ties go to the better source
 * popularity rank, then id. Returns the parts and the score.
 */
export function buildTrendingIdsQuery(o: TrendingIdsOptions): SQL {
  const days = Math.max(1, Math.floor(o.days ?? TRENDING_WINDOW_DAYS));
  const since = sql`now() - make_interval(days => ${days}::int)`;
  const w = TRENDING_WEIGHTS;
  return sql`
    WITH signals AS (
      SELECT v.title_id, v.views AS views, 0 AS favorites, 0 AS ratings
      FROM title_views_daily v
      WHERE v.day > (now() AT TIME ZONE 'utc')::date - ${days}::int
      UNION ALL
      SELECT f.title_id, 0, 1, 0
      FROM title_favorites f
      JOIN profiles p ON p.id = f.user_id AND p.is_suspended = false
      WHERE f.created_at > ${since}
      UNION ALL
      SELECT r.title_id, 0, 0, 1
      FROM ratings r
      JOIN profiles p ON p.id = r.user_id AND p.is_suspended = false
      WHERE r.updated_at > ${since}
    )
    SELECT s.title_id,
      sum(s.views)::int AS views,
      sum(s.favorites)::int AS favorites,
      sum(s.ratings)::int AS ratings,
      (${w.view} * sum(s.views) + ${w.favorite} * sum(s.favorites) + ${w.rating} * sum(s.ratings))::int AS score
    FROM signals s
    JOIN titles t ON t.id = s.title_id
    WHERE ${sql.join(catalogFilterConds(o), sql` AND `)}
    GROUP BY s.title_id, t.source_popularity_rank
    ORDER BY score DESC, NULLIF(t.source_popularity_rank, 0) ASC NULLS LAST, s.title_id ASC
    LIMIT ${clampLimit(o.limit)}`;
}

/**
 * "Just announced": the source numbers its entries in the order it adds
 * them, so the highest numeric external id means the newest announcement.
 * Titles without one sort last, newest imported first. One aggregate join,
 * so it stays fast with or without the 0037 index.
 */
export function buildAnnouncedIdsQuery(
  o: CatalogFilterOptions & { limit: number }
): SQL {
  return sql`
    WITH cand AS (
      SELECT t.id, t.created_at FROM titles t
      WHERE ${sql.join(catalogFilterConds(o), sql` AND `)}
    )
    SELECT c.id AS title_id
    FROM cand c
    LEFT JOIN (
      SELECT e.title_id,
             max(CASE WHEN e.external_id ~ '^[0-9]+$' THEN e.external_id::bigint END) AS entry
      FROM external_ids e
      WHERE e.title_id IN (SELECT id FROM cand)
      GROUP BY e.title_id
    ) x ON x.title_id = c.id
    ORDER BY x.entry DESC NULLS LAST, c.created_at DESC, c.id ASC
    LIMIT ${clampLimit(o.limit)}`;
}

export interface MostInterestedOptions extends CatalogFilterOptions {
  limit: number;
  days?: number;
}

/**
 * "Most interested this week": titles the most members put on Plan to
 * watch/read in the window (counted by distinct member, suspended members
 * left out). Counts only; no member is named. Ties go to source popularity.
 */
export function buildMostInterestedIdsQuery(o: MostInterestedOptions): SQL {
  const days = Math.max(1, Math.floor(o.days ?? TRENDING_WINDOW_DAYS));
  const conds = [
    sql`le.status = 'plan_to'`,
    sql`le.updated_at > now() - make_interval(days => ${days}::int)`,
    sql`p.is_suspended = false`,
    ...catalogFilterConds(o),
  ];
  return sql`
    SELECT le.title_id, count(DISTINCT le.user_id)::int AS interested
    FROM library_entries le
    JOIN profiles p ON p.id = le.user_id
    JOIN titles t ON t.id = le.title_id
    WHERE ${sql.join(conds, sql` AND `)}
    GROUP BY le.title_id, t.source_popularity_rank
    ORDER BY interested DESC, NULLIF(t.source_popularity_rank, 0) ASC NULLS LAST, le.title_id
    LIMIT ${clampLimit(o.limit)}`;
}
