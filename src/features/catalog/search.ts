import "server-only";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, inArray, sql } from "drizzle-orm";
import type { MediaType } from "@/lib/types";
import { isDevUnpublishedMode } from "./queries";

export interface SearchOptions {
  type?: MediaType;
  limit?: number;
}

export interface SearchResult {
  id: string;
  slug: string;
  type: MediaType;
  title: string;
  year: number;
  genres: string[];
  coverImageUrl?: string | null;
  reason?: string;
  score?: number;
}

/**
 * Normalizes user search input by lowercasing, stripping accents,
 * removing special punctuation, and collapsing multiple whitespaces.
 */
export function normalizeSearchTerm(term: string): string {
  return term
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Search canonical titles using pg_trgm similarity + exact prefix/contains ranking boosts.
 * Respects rights-gating rules and returns within <150ms.
 */
export async function searchTitles(
  query: string,
  options: SearchOptions = {}
): Promise<SearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const normalized = normalizeSearchTerm(trimmed);
  if (!normalized) {
    return [];
  }

  const limit = Math.min(Math.max(options.limit ?? 10, 1), 25);
  const showUnpublished = isDevUnpublishedMode();
  const prefixPattern = `${normalized}%`;
  const containsPattern = `%${normalized}%`;

  const typeFilter = options.type ? sql`AND t.type = ${options.type}` : sql``;

  const publishFilter = showUnpublished
    ? sql``
    : sql`AND t.is_publishable = true`;

  const querySql = sql`
    WITH matched_titles AS (
      SELECT 
        t.id,
        t.slug,
        t.type,
        t.title,
        t.title_english,
        t.year,
        t.source_popularity_rank,
        GREATEST(
          CASE 
            WHEN lower(t.title) LIKE ${prefixPattern} OR t.normalized_title LIKE ${prefixPattern} OR lower(coalesce(t.title_english, '')) LIKE ${prefixPattern} THEN 1.0
            WHEN lower(t.title) LIKE ${containsPattern} OR t.normalized_title LIKE ${containsPattern} OR lower(coalesce(t.title_english, '')) LIKE ${containsPattern} THEN 0.85
            ELSE GREATEST(
              similarity(t.normalized_title, ${normalized}),
              similarity(coalesce(t.title_english, ''), ${normalized})
            )
          END,
          COALESCE(MAX(
            CASE 
              WHEN a.normalized_name LIKE ${prefixPattern} THEN 0.80
              WHEN a.normalized_name LIKE ${containsPattern} THEN 0.65
              ELSE similarity(a.normalized_name, ${normalized}) * 0.6
            END
          ), 0)
        ) AS match_score,
        CASE 
          WHEN lower(t.title) LIKE ${prefixPattern} OR t.normalized_title LIKE ${prefixPattern} OR lower(coalesce(t.title_english, '')) LIKE ${prefixPattern} THEN 'exact_prefix'
          WHEN lower(t.title) LIKE ${containsPattern} OR t.normalized_title LIKE ${containsPattern} OR lower(coalesce(t.title_english, '')) LIKE ${containsPattern} THEN 'title_contains'
          WHEN similarity(t.normalized_title, ${normalized}) >= 0.2 OR similarity(coalesce(t.title_english, ''), ${normalized}) >= 0.2 THEN 'title_similarity'
          WHEN MAX(CASE WHEN a.normalized_name LIKE ${prefixPattern} THEN 1 ELSE 0 END) = 1 THEN 'alt_name_prefix'
          ELSE 'alt_name_similarity'
        END AS match_reason
      FROM titles t
      LEFT JOIN title_alt_names a ON a.title_id = t.id
      WHERE 1=1
        ${publishFilter}
        ${typeFilter}
        AND (
          lower(t.title) LIKE ${containsPattern}
          OR t.normalized_title LIKE ${containsPattern}
          OR lower(coalesce(t.title_english, '')) LIKE ${containsPattern}
          OR similarity(t.normalized_title, ${normalized}) >= 0.15
          OR similarity(coalesce(t.title_english, ''), ${normalized}) >= 0.15
          OR a.normalized_name LIKE ${containsPattern}
          OR similarity(a.normalized_name, ${normalized}) >= 0.15
        )
      GROUP BY t.id, t.slug, t.type, t.title, t.title_english, t.year, t.source_popularity_rank, t.normalized_title
    )
    SELECT 
      id,
      slug,
      type,
      title,
      title_english,
      year,
      match_score,
      match_reason
    FROM matched_titles
    WHERE match_score >= 0.15
    ORDER BY 
      match_score DESC,
      source_popularity_rank ASC NULLS LAST,
      year DESC NULLS LAST
    LIMIT ${limit};
  `;

  const rows = (await db.execute(querySql)) as unknown as Array<{
    id: string;
    slug: string;
    type: string;
    title: string;
    title_english?: string | null;
    year: number | null;
    match_score: number | string;
    match_reason: string;
  }>;

  if (!rows || rows.length === 0) {
    return [];
  }

  const titleIds = rows.map((r) => r.id);

  // Fetch genres for the matched titles
  const genreRows = await db
    .select({
      titleId: schema.titleGenres.titleId,
      genreName: schema.genres.name,
    })
    .from(schema.titleGenres)
    .innerJoin(schema.genres, eq(schema.titleGenres.genreId, schema.genres.id))
    .where(inArray(schema.titleGenres.titleId, titleIds));

  const genresByTitle = new Map<string, string[]>();
  for (const g of genreRows) {
    const list = genresByTitle.get(g.titleId) || [];
    list.push(g.genreName);
    genresByTitle.set(g.titleId, list);
  }

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    type: r.type as MediaType,
    title: r.title_english || r.title,
    year: r.year ?? 2024,
    coverImageUrl: null,
    genres: genresByTitle.get(r.id) || [],
    reason: r.match_reason,
    score: Number(r.match_score),
  }));
}
