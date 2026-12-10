/**
 * Raw SQL for studio pages (/studio/[slug]). Pure module so PGlite tests run
 * the same SQL. Every count and list passes the title rights gate.
 */
import { sql, type SQL } from "drizzle-orm";
import {
  publishableCheck,
  titleLiteColumns,
} from "@/features/platform/title-lite";
import type { MediaType } from "@/lib/types";

/** Titles per studio page. */
export const STUDIO_PAGE_SIZE = 48;
/** Highest page number a URL may ask for. */
export const STUDIO_MAX_PAGE = 50;

/**
 * One studio with its publishable title count per media type. Returns no
 * row when the slug is unknown or the studio has no publishable titles, so
 * an empty studio and a missing one look the same.
 */
export function buildStudioQuery(o: { slug: string; isDevMode: boolean }): SQL {
  return sql`
    SELECT s.id, s.slug, s.name, t.type, count(*)::int AS titles
    FROM studios s
    JOIN title_studios ts ON ts.studio_id = s.id
    JOIN titles t ON t.id = ts.title_id
    WHERE s.slug = ${o.slug}
      AND ${publishableCheck(o.isDevMode)}
    GROUP BY s.id, s.slug, s.name, t.type
    ORDER BY t.type ASC
  `;
}

/**
 * One page of a studio's publishable titles, most popular first. Fetches
 * one extra row so the caller knows whether a next page exists.
 */
export function buildStudioTitlesQuery(o: {
  studioId: string;
  isDevMode: boolean;
  type?: MediaType;
  page: number;
  pageSize?: number;
}): SQL {
  const size = o.pageSize ?? STUDIO_PAGE_SIZE;
  const page = Math.min(Math.max(1, Math.floor(o.page)), STUDIO_MAX_PAGE);
  const typeFilter = o.type ? sql`AND t.type = ${o.type}` : sql``;
  return sql`
    SELECT ${titleLiteColumns("t")}
    FROM title_studios ts
    JOIN titles t ON t.id = ts.title_id
    WHERE ts.studio_id = ${o.studioId}::uuid
      AND ${publishableCheck(o.isDevMode)}
      ${typeFilter}
    ORDER BY t.source_popularity_rank ASC NULLS LAST, t.year DESC NULLS LAST, t.id ASC
    LIMIT ${size + 1}
    OFFSET ${(page - 1) * size}
  `;
}
