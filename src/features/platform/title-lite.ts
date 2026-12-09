/**
 * Small title shape shared by the platform v2 surfaces (charts, For You,
 * season hub, arena, tier lists, clubs). Pure module.
 */
import { sql, type SQL } from "drizzle-orm";
import type { MediaType } from "@/lib/types";

export interface TitleLite {
  id: string;
  slug: string;
  title: string;
  type: MediaType;
  year: number | null;
  format: string | null;
  coverUrl: string | null;
}

export interface TitleLiteRow {
  title_id: string;
  slug: string;
  display_title: string;
  type: string;
  year: number | null;
  format: string | null;
  cover_source_url: string | null;
}

/** Columns for TitleLite from a `titles` alias. Pair with mapTitleLite. */
export function titleLiteColumns(alias = "t"): SQL {
  const a = sql.raw(alias);
  return sql`${a}.id AS title_id, ${a}.slug, coalesce(${a}.title_english, ${a}.title) AS display_title, ${a}.type, ${a}.year, ${a}.format, ${a}.cover_source_url`;
}

/** Rights gate for raw SQL. Dev unpublished mode shows everything. */
export function publishableCheck(isDevMode: boolean, alias = "t"): SQL {
  return isDevMode ? sql`true` : sql`${sql.raw(alias)}.is_publishable = true`;
}

export function mapTitleLite(row: TitleLiteRow): TitleLite {
  return {
    id: row.title_id,
    slug: row.slug,
    title: row.display_title,
    type: row.type as MediaType,
    year: row.year === null || row.year === undefined ? null : Number(row.year),
    format: row.format,
    coverUrl: row.cover_source_url,
  };
}

/** 0..10 score from a mean verdict on the 1..6 scale (Skip=0 .. Goated=10). */
export function meanVerdictToScore(mean: number): number {
  return Math.max(0, Math.min(10, (mean - 1) * 2));
}
