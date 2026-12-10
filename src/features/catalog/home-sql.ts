/**
 * Raw SQL builders for the home page "Where to watch" rows.
 * Pure module: no database access, so PGlite tests run the exact same SQL.
 */
import { sql, type SQL } from "drizzle-orm";
import { publishableCheck } from "@/features/platform/title-lite";

/**
 * Streaming services with the most visible titles, most first. Only services
 * with at least `minTitles` titles qualify, so a row is never near-empty.
 */
export function buildTopPlatformsQuery(o: {
  limit: number;
  minTitles: number;
  isDevMode: boolean;
}): SQL {
  return sql`
    SELECT l.platform_name, count(DISTINCT l.title_id)::int AS titles
    FROM title_streaming_links l
    JOIN titles t ON t.id = l.title_id
    WHERE ${publishableCheck(o.isDevMode)}
    GROUP BY l.platform_name
    HAVING count(DISTINCT l.title_id) >= ${Math.max(1, Math.floor(o.minTitles))}
    ORDER BY titles DESC, l.platform_name
    LIMIT ${Math.min(Math.max(1, Math.floor(o.limit)), 10)}`;
}

/** Title ids on one service, most popular first (rank 0 counts as unranked). */
export function buildPlatformTitleIdsQuery(o: {
  platform: string;
  limit: number;
  isDevMode: boolean;
}): SQL {
  return sql`
    SELECT t.id AS title_id
    FROM titles t
    WHERE ${publishableCheck(o.isDevMode)}
      AND EXISTS (
        SELECT 1 FROM title_streaming_links l
        WHERE l.title_id = t.id AND l.platform_name = ${o.platform}
      )
    ORDER BY NULLIF(t.source_popularity_rank, 0) ASC NULLS LAST, t.id
    LIMIT ${Math.min(Math.max(1, Math.floor(o.limit)), 48)}`;
}
