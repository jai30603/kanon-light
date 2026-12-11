import { sql, type SQL } from "drizzle-orm";
import { publishableCheck } from "@/features/platform/title-lite";
import { PROMO_FORMATS } from "./views-sql";

/** Below this many verdicts a title has no score to rank by. */
export const RECOMMEND_MIN_VERDICTS = 3;

export interface RecommendationsOptions {
  titleId: string;
  limit: number;
  isDevMode: boolean;
  /** Left out, e.g. the title's own franchise. */
  excludeIds?: string[];
}

/**
 * "If you liked this": titles of the same type that share the most genres
 * with this one, then the best community score (the 0-10 scale used on title
 * pages; null below RECOMMEND_MIN_VERDICTS), then source popularity. Upcoming
 * titles, promo clips and unpublishable titles are left out.
 */
export function buildRecommendationsQuery(o: RecommendationsOptions): SQL {
  const limit = Math.min(Math.max(1, Math.floor(o.limit)), 24);
  const exclude = (o.excludeIds ?? []).filter(Boolean);
  const excludeCond =
    exclude.length > 0
      ? sql`AND t.id NOT IN (${sql.join(
          exclude.map((id) => sql`${id}::uuid`),
          sql`, `
        )})`
      : sql``;
  return sql`
    WITH me AS (
      SELECT id, type FROM titles WHERE id = ${o.titleId}::uuid
    ),
    shared AS (
      SELECT tg.title_id, count(*)::int AS shared
      FROM title_genres mine
      JOIN title_genres tg ON tg.genre_id = mine.genre_id
      WHERE mine.title_id = ${o.titleId}::uuid
        AND tg.title_id <> ${o.titleId}::uuid
      GROUP BY tg.title_id
    )
    SELECT t.id AS title_id, s.shared,
      CASE WHEN coalesce(v.total_count, 0) >= ${RECOMMEND_MIN_VERDICTS}
        THEN round(((v.v2_count + 2 * v.v3_count + 3 * v.v4_count + 4 * v.v5_count + 5 * v.v6_count)::numeric
          / (5 * v.total_count)) * 100) / 10
      END::float AS score
    FROM shared s
    JOIN titles t ON t.id = s.title_id
    JOIN me ON me.type = t.type
    LEFT JOIN titles_verdict_summary v ON v.title_id = t.id
    WHERE t.status <> 'upcoming'
      AND coalesce(lower(t.format), '') NOT IN (${sql.join(
        PROMO_FORMATS.map((f) => sql`${f}`),
        sql`, `
      )})
      AND ${publishableCheck(o.isDevMode)}
      ${excludeCond}
    ORDER BY s.shared DESC, score DESC NULLS LAST,
      NULLIF(t.source_popularity_rank, 0) ASC NULLS LAST, t.id ASC
    LIMIT ${limit}`;
}
