import "server-only";
import { db } from "@/db";
import * as schema from "@/db/schema";
import {
  eq,
  and,
  desc,
  asc,
  sql,
  inArray,
  count,
  notInArray,
} from "drizzle-orm";
import type { Title, MediaType } from "@/lib/types";
import { EXCLUDED_GENRE_SLUGS } from "@/features/taste-card/genre-identity";
import {
  buildAnnouncedIdsQuery,
  buildMostInterestedIdsQuery,
  PROMO_FORMATS,
  buildTrendingIdsQuery,
} from "@/features/catalog/views-sql";
import {
  buildPlatformTitleIdsQuery,
  buildTopPlatformsQuery,
} from "@/features/catalog/home-sql";
import { queryRows } from "@/features/platform/run";
import { buildRecommendationsQuery } from "./recommend-sql";
import { listMostFired } from "@/features/interest/queries";
import { communityScore, type VerdictLevel } from "@/lib/verdict-config";
import { logger } from "@/lib/logger";

export function isDevUnpublishedMode(): boolean {
  return (
    process.env.DEV_SHOW_UNPUBLISHED === "true" &&
    process.env.NODE_ENV !== "production"
  );
}

const GRADIENT_PRESETS = [
  {
    cover: "from-purple-900/60 via-surface-2 to-background",
    backdrop: "from-purple-950/40 via-surface to-background",
  },
  {
    cover: "from-cyan-950/70 via-surface-2 to-background",
    backdrop: "from-cyan-950/40 via-surface to-background",
  },
  {
    cover: "from-amber-950/70 via-surface-2 to-background",
    backdrop: "from-amber-950/40 via-surface to-background",
  },
  {
    cover: "from-rose-950/80 via-surface-2 to-background",
    backdrop: "from-rose-950/40 via-surface to-background",
  },
  {
    cover: "from-indigo-950/70 via-surface-2 to-background",
    backdrop: "from-indigo-950/40 via-surface to-background",
  },
  {
    cover: "from-emerald-950/70 via-surface-2 to-background",
    backdrop: "from-emerald-950/40 via-surface to-background",
  },
];

function getDeterministicGradients(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % GRADIENT_PRESETS.length;
  return GRADIENT_PRESETS[index];
}

export function mapStatusToUi(
  status: string
): "releasing" | "completed" | "upcoming" {
  if (status === "ongoing" || status === "hiatus") return "releasing";
  if (status === "upcoming") return "upcoming";
  // finished, cancelled and unknown carry no "coming soon" promise.
  return "completed";
}

function formatEpisodesOrChapters(
  row: typeof schema.titles.$inferSelect
): string {
  if (row.type === "anime") {
    return row.episodes ? `${row.episodes} eps` : "TBA";
  }
  if (row.chapters) {
    return `${row.chapters} ch`;
  }
  if (row.volumes) {
    return `${row.volumes} vols`;
  }
  return "Ongoing";
}

export function getCountText(
  row: Pick<
    typeof schema.titles.$inferSelect,
    "type" | "episodes" | "chapters" | "volumes"
  >
): string | null {
  if (row.type === "anime") {
    return row.episodes ? `${row.episodes} eps` : null;
  }
  if (row.chapters) {
    return `${row.chapters} ch`;
  }
  if (row.volumes) {
    return `${row.volumes} vols`;
  }
  return null;
}

export function formatMediaFormat(
  row: typeof schema.titles.$inferSelect
): string {
  const count = getCountText(row);
  if (row.format) {
    return count ? `${row.format} (${count})` : row.format;
  }
  const epText = formatEpisodesOrChapters(row);
  if (row.type === "anime") {
    return `TV (${epText})`;
  }
  if (row.type === "manhwa") {
    return `Webtoon (${epText})`;
  }
  if (row.type === "novel") {
    return `Novel (${epText})`;
  }
  return `Manga (${epText})`;
}

export interface TitleRelations {
  genres: string[];
  studios: string[];
  studioLinks?: Array<{ slug: string; name: string }>;
  authors: string[];
  altNames: string[];
  externalIds: Array<{ provider: string; externalId: string }>;
  streamingLinks: Array<{ id: string; platformName: string; url: string }>;
  /** Real member verdict counts from titles_verdict_summary (zeros if none). */
  verdictCounts?: Record<VerdictLevel, number>;
}

const EMPTY_VERDICT_COUNTS: Record<VerdictLevel, number> = {
  1: 0,
  2: 0,
  3: 0,
  4: 0,
  5: 0,
  6: 0,
};

export function mapRowToTitle(
  row: typeof schema.titles.$inferSelect,
  relations: Partial<TitleRelations> = {}
): Title {
  const gradients = getDeterministicGradients(row.slug || row.id);
  const genres = relations.genres ?? [];
  const verdictCounts = relations.verdictCounts ?? EMPTY_VERDICT_COUNTS;
  const studios = relations.studios || [];
  const authors = relations.authors || [];
  const altNames = relations.altNames || [];
  const externalIds = relations.externalIds || [];
  const streamingLinks = relations.streamingLinks || [];

  const combinedCredits = [...studios, ...authors];
  const studiosOrAuthors =
    combinedCredits.length > 0
      ? combinedCredits
      : [row.type === "anime" ? "Animation Studio" : "Author / Artist"];

  return {
    id: row.id,
    slug: row.slug,
    type: row.type as MediaType,
    title: row.titleEnglish || row.title,
    nativeTitle: row.titleNative || row.title,
    englishTitle: row.titleEnglish || undefined,
    altNames: altNames.length > 0 ? altNames : undefined,
    year: row.year ?? null,
    format: formatMediaFormat(row),
    season: row.season
      ? `${row.season.charAt(0).toUpperCase() + row.season.slice(1)} ${row.year ?? ""}`.trim()
      : undefined,
    status: mapStatusToUi(row.status),
    synopsis: row.synopsis || "No synopsis available for this title.",
    genres,
    episodesOrChapters: formatEpisodesOrChapters(row),
    studiosOrAuthors,
    studios: studios.length > 0 ? studios : undefined,
    studioLinks:
      relations.studioLinks && relations.studioLinks.length > 0
        ? relations.studioLinks
        : undefined,
    authors: authors.length > 0 ? authors : undefined,
    score: communityScore(verdictCounts),
    rank: row.sourcePopularityRank ?? null,
    popularity: row.sourcePopularityRank ?? null,
    coverImageUrl: row.coverSourceUrl,
    episodes: row.episodes,
    chapters: row.chapters,
    volumes: row.volumes,
    durationMinutes: row.durationMinutes,
    countryOfOrigin: row.countryOfOrigin,
    ageRating: row.ageRating,
    rawStatus: row.status,
    externalIds,
    streamingLinks: streamingLinks.length > 0 ? streamingLinks : undefined,
    trailerYoutubeId: row.trailerYoutubeId || undefined,
    trailerFirstSeenAt: row.trailerFirstSeenAt
      ? row.trailerFirstSeenAt.toISOString()
      : row.trailerYoutubeId
        ? row.createdAt.toISOString()
        : undefined,
    coverGradient: gradients.cover,
    backdropGradient: gradients.backdrop,
    verdictDistribution: { ...verdictCounts },
    totalReviews: 0,
    totalTracking: 0,
  };
}

/**
 * Fetch relations (genres, studios, authors, altNames, externalIds, streamingLinks) for a batch of title IDs
 */
async function fetchTitleRelations(
  titleIds: string[],
  includeFull: boolean = false
): Promise<Map<string, TitleRelations>> {
  const result = new Map<string, TitleRelations>();
  if (titleIds.length === 0) {
    return result;
  }

  for (const id of titleIds) {
    result.set(id, {
      genres: [],
      studios: [],
      studioLinks: [],
      authors: [],
      altNames: [],
      externalIds: [],
      streamingLinks: [],
    });
  }

  const summaryPromise = db
    .select()
    .from(schema.titlesVerdictSummary)
    .where(inArray(schema.titlesVerdictSummary.titleId, titleIds))
    .then((rows) => {
      for (const r of rows) {
        const rel = result.get(r.titleId);
        if (rel) {
          rel.verdictCounts = {
            1: r.v1Count,
            2: r.v2Count,
            3: r.v3Count,
            4: r.v4Count,
            5: r.v5Count,
            6: r.v6Count,
          };
        }
      }
    })
    .catch(() => undefined);

  const genrePromise = db
    .select({
      titleId: schema.titleGenres.titleId,
      genreName: schema.genres.name,
    })
    .from(schema.titleGenres)
    .innerJoin(schema.genres, eq(schema.titleGenres.genreId, schema.genres.id))
    .where(
      and(
        inArray(schema.titleGenres.titleId, titleIds),
        // Metadata tags such as "Award Winning" are not genres to show.
        notInArray(schema.genres.slug, [...EXCLUDED_GENRE_SLUGS])
      )
    );

  if (!includeFull) {
    const [genreRows] = await Promise.all([genrePromise, summaryPromise]);
    for (const r of genreRows) {
      result.get(r.titleId)?.genres.push(r.genreName);
    }
    return result;
  }

  const [
    genreRows,
    studioRows,
    peopleRows,
    altNameRows,
    externalIdRows,
    streamingRows,
  ] = await Promise.all([
    genrePromise,
    db
      .select({
        titleId: schema.titleStudios.titleId,
        studioName: schema.studios.name,
        studioSlug: schema.studios.slug,
      })
      .from(schema.titleStudios)
      .innerJoin(
        schema.studios,
        eq(schema.titleStudios.studioId, schema.studios.id)
      )
      .where(inArray(schema.titleStudios.titleId, titleIds)),

    db
      .select({
        titleId: schema.titlePeople.titleId,
        personName: schema.people.name,
      })
      .from(schema.titlePeople)
      .innerJoin(
        schema.people,
        eq(schema.titlePeople.personId, schema.people.id)
      )
      .where(inArray(schema.titlePeople.titleId, titleIds)),

    db
      .select({
        titleId: schema.titleAltNames.titleId,
        name: schema.titleAltNames.name,
      })
      .from(schema.titleAltNames)
      .where(inArray(schema.titleAltNames.titleId, titleIds)),

    db
      .select({
        titleId: schema.externalIds.titleId,
        provider: schema.externalIds.provider,
        externalId: schema.externalIds.externalId,
      })
      .from(schema.externalIds)
      .where(inArray(schema.externalIds.titleId, titleIds)),

    db
      .select({
        id: schema.titleStreamingLinks.id,
        titleId: schema.titleStreamingLinks.titleId,
        platformName: schema.titleStreamingLinks.platformName,
        url: schema.titleStreamingLinks.url,
      })
      .from(schema.titleStreamingLinks)
      .where(inArray(schema.titleStreamingLinks.titleId, titleIds)),
  ]);

  for (const r of genreRows) {
    result.get(r.titleId)?.genres.push(r.genreName);
  }
  for (const r of studioRows) {
    const rel = result.get(r.titleId);
    rel?.studios.push(r.studioName);
    rel?.studioLinks?.push({ slug: r.studioSlug, name: r.studioName });
  }
  for (const r of peopleRows) {
    result.get(r.titleId)?.authors.push(r.personName);
  }
  for (const r of altNameRows) {
    result.get(r.titleId)?.altNames.push(r.name);
  }
  for (const r of externalIdRows) {
    result.get(r.titleId)?.externalIds.push({
      provider: r.provider,
      externalId: r.externalId,
    });
  }
  for (const r of streamingRows) {
    result.get(r.titleId)?.streamingLinks.push({
      id: r.id,
      platformName: r.platformName,
      url: r.url,
    });
  }

  await summaryPromise;
  return result;
}

export function getPublishableCondition() {
  if (isDevUnpublishedMode()) {
    return undefined;
  }
  return eq(schema.titles.isPublishable, true);
}

/**
 * Asserts that a title exists and is writable (publishable).
 * In development unpublished mode (DEV_SHOW_UNPUBLISHED="true" in non-prod),
 * unpublishable titles are allowed. In all other cases, titles.isPublishable must be true.
 * Returns generic { ok: false, error: "Title not found." } if missing or unpublishable (no oracle).
 */
export async function assertWritableTitle(titleId: string): Promise<
  | {
      ok: true;
      title: {
        id: string;
        slug: string;
        type?: string;
        episodes?: number | null;
        chapters?: number | null;
      };
    }
  | { ok: false; error: string }
> {
  const publishCond = getPublishableCondition();
  const conditions = [eq(schema.titles.id, titleId)];
  if (publishCond) {
    conditions.push(publishCond);
  }

  const [row] = await db
    .select({
      id: schema.titles.id,
      slug: schema.titles.slug,
      type: schema.titles.type,
      episodes: schema.titles.episodes,
      chapters: schema.titles.chapters,
    })
    .from(schema.titles)
    .where(and(...conditions))
    .limit(1);

  if (!row) {
    return { ok: false, error: "Title not found." };
  }

  return { ok: true, title: row };
}

/**
 * Retrieve a title by unique slug with full real relations
 */
export async function getTitleBySlug(slug: string): Promise<{
  title: Title;
  raw: typeof schema.titles.$inferSelect;
  attributionText?: string;
} | null> {
  const publishCond = getPublishableCondition();
  const conditions = [eq(schema.titles.slug, slug)];
  if (publishCond) conditions.push(publishCond);

  const [row] = await db
    .select()
    .from(schema.titles)
    .where(and(...conditions))
    .limit(1);

  if (!row) return null;

  const relationsMap = await fetchTitleRelations([row.id], true);
  const relations = relationsMap.get(row.id);

  let attributionText: string | undefined;
  if (row.primarySource) {
    const [source] = await db
      .select({ attributionText: schema.sources.attributionText })
      .from(schema.sources)
      .where(eq(schema.sources.id, row.primarySource))
      .limit(1);
    attributionText = source?.attributionText || undefined;
  }

  return {
    title: mapRowToTitle(row, relations),
    raw: row,
    attributionText,
  };
}

/**
 * List trending / top popularity titles
 */
export async function listTrending(
  type?: MediaType,
  limit: number = 10
): Promise<Title[]> {
  const publishCond = getPublishableCondition();
  const conditions = [];
  if (publishCond) conditions.push(publishCond);
  if (type) conditions.push(eq(schema.titles.type, type));

  const rows = await db
    .select()
    .from(schema.titles)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(
      sql`${rankedOrNull} ASC NULLS LAST`,
      desc(schema.titles.year),
      desc(schema.titles.createdAt)
    )
    .limit(limit);

  if (rows.length === 0) return [];

  const titleIds = rows.map((r) => r.id);
  const relationsMap = await fetchTitleRelations(titleIds);

  return rows.map((r) => mapRowToTitle(r, relationsMap.get(r.id)));
}

/**
 * Source popularity rank with 0 read as unranked: the source reports 0 for
 * entries it has not ranked yet, which would otherwise sort ahead of #1.
 */
const rankedOrNull = sql`NULLIF(${schema.titles.sourcePopularityRank}, 0)`;

export type CatalogRowSort =
  "popular" | "newest" | "anticipated" | "announced" | "trending";

export interface CatalogRowOptions {
  type?: MediaType;
  /** Several types at once (ignored when type is set). */
  types?: MediaType[];
  /** Raw titles.status values to include (e.g. ["ongoing"]). */
  statuses?: string[];
  /** Raw titles.status values to leave out (e.g. ["upcoming"]). */
  excludeStatuses?: string[];
  sort: CatalogRowSort;
  /** Leave out titles dated after this year (unreleased far-future entries). */
  maxYear?: number;
  /** Leave out titles dated before this year (e.g. long-running shows). */
  minYear?: number;
  /** Formats to leave out; defaults to promos (music videos, PVs, CMs). */
  excludeFormats?: readonly string[];
  limit?: number;
}

/**
 * Home and hub rows, recomputed on every request from the live catalog:
 * - "popular": source popularity rank.
 * - "newest": latest year and season first, then popularity.
 * - "anticipated": by popularity, earliest year first (for upcoming titles).
 * - "announced": newest source entry first, so a title the source just
 *   added (a new announcement) leads the row.
 * - "trending": most Kanon Light page views in the last 7 days, filled up
 *   with popular titles when too few titles have views.
 * Unranked titles always sort last.
 */
export async function listCatalogRow(
  options: CatalogRowOptions
): Promise<Title[]> {
  if (options.sort === "trending") return listTrendingRow(options);
  if (options.sort === "announced") return listAnnouncedRow(options);
  const conditions = [];
  const publishCond = getPublishableCondition();
  if (publishCond) conditions.push(publishCond);
  if (options.type) conditions.push(eq(schema.titles.type, options.type));
  else if (options.types?.length) {
    conditions.push(inArray(schema.titles.type, options.types));
  }
  if (options.statuses?.length) {
    conditions.push(inArray(schema.titles.status, options.statuses));
  }
  if (options.excludeStatuses?.length) {
    conditions.push(
      sql`${schema.titles.status} NOT IN (${sql.join(
        options.excludeStatuses.map((s) => sql`${s}`),
        sql`, `
      )})`
    );
  }
  if (options.maxYear !== undefined) {
    conditions.push(sql`${schema.titles.year} <= ${options.maxYear}`);
  }
  if (options.minYear !== undefined) {
    conditions.push(sql`${schema.titles.year} >= ${options.minYear}`);
  }
  const excludeFormats = options.excludeFormats ?? PROMO_FORMATS;
  if (excludeFormats.length) {
    conditions.push(
      sql`coalesce(lower(${schema.titles.format}), '') NOT IN (${sql.join(
        excludeFormats.map((f) => sql`${f}`),
        sql`, `
      )})`
    );
  }

  const seasonOrder = sql`CASE ${schema.titles.season}
    WHEN 'fall' THEN 4 WHEN 'summer' THEN 3 WHEN 'spring' THEN 2
    WHEN 'winter' THEN 1 ELSE 0 END`;
  const rankLast = sql`${rankedOrNull} ASC NULLS LAST`;

  const orderBy =
    options.sort === "newest"
      ? [
          sql`${schema.titles.year} DESC NULLS LAST`,
          sql`${seasonOrder} DESC`,
          rankLast,
          asc(schema.titles.id),
        ]
      : [
          rankLast,
          sql`${schema.titles.year} ${options.sort === "anticipated" ? sql`ASC` : sql`DESC`} NULLS LAST`,
          asc(schema.titles.id),
        ];

  try {
    const rows = await db
      .select()
      .from(schema.titles)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(...orderBy)
      .limit(Math.min(Math.max(1, options.limit ?? 12), 48));
    if (rows.length === 0) return [];
    const relationsMap = await fetchTitleRelations(rows.map((r) => r.id));
    return rows.map((r) => mapRowToTitle(r, relationsMap.get(r.id)));
  } catch (err) {
    logger.error("listCatalogRow failed", err);
    return [];
  }
}

/** Titles by id, in the order given. Missing ids are skipped. */
export async function listTitlesByIdsInOrder(ids: string[]): Promise<Title[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select()
    .from(schema.titles)
    .where(inArray(schema.titles.id, ids));
  const relationsMap = await fetchTitleRelations(rows.map((r) => r.id));
  const byId = new Map(
    rows.map((r) => [r.id, mapRowToTitle(r, relationsMap.get(r.id))])
  );
  return ids.flatMap((id) => {
    const t = byId.get(id);
    return t ? [t] : [];
  });
}

/** "Just announced": newest source entries first (see buildAnnouncedIdsQuery). */
async function listAnnouncedRow(options: CatalogRowOptions): Promise<Title[]> {
  try {
    const rows = await queryRows<{ title_id: string }>(
      buildAnnouncedIdsQuery({
        types: options.type ? [options.type] : options.types,
        statuses: options.statuses,
        excludeFormats: options.excludeFormats ?? PROMO_FORMATS,
        excludeStatuses: options.excludeStatuses,
        limit: options.limit ?? 12,
        isDevMode: isDevUnpublishedMode(),
      })
    );
    return await listTitlesByIdsInOrder(rows.map((r) => r.title_id));
  } catch (err) {
    logger.error("listAnnouncedRow failed", err);
    return [];
  }
}

/**
 * Trending: most viewed on Kanon Light in the last 7 days, then popular
 * titles to fill the row. Falls back to popularity alone when the views
 * table is missing (migration 0037 not applied) or the query fails.
 */
async function listTrendingRow(options: CatalogRowOptions): Promise<Title[]> {
  const limit = Math.min(Math.max(1, options.limit ?? 12), 48);
  let viewed: Title[] = [];
  try {
    const rows = await queryRows<{ title_id: string }>(
      buildTrendingIdsQuery({
        types: options.type ? [options.type] : options.types,
        statuses: options.statuses,
        excludeFormats: options.excludeFormats ?? PROMO_FORMATS,
        excludeStatuses: options.excludeStatuses,
        limit,
        isDevMode: isDevUnpublishedMode(),
      })
    );
    viewed = await listTitlesByIdsInOrder(rows.map((r) => r.title_id));
  } catch (err) {
    logger.warn(
      "catalog",
      "Trending by views unavailable, using popularity",
      err
    );
  }
  if (viewed.length >= limit) return viewed.slice(0, limit);
  const fill = await listCatalogRow({
    ...options,
    sort: "popular",
    limit: Math.min(limit + viewed.length, 48),
  });
  const seen = new Set(viewed.map((t) => t.id));
  return [...viewed, ...fill.filter((t) => !seen.has(t.id))].slice(0, limit);
}

/**
 * Home "Most interested this week": titles the most members added to Plan to
 * in the last 7 days, with the member count. When fewer than `limit` qualify,
 * the most anticipated upcoming titles fill the row (no count shown for
 * those). Fails soft to the fill alone.
 */
export async function listMostInterestedRow(
  limit = 12,
  useFires = false
): Promise<{ items: Title[]; counts: Record<string, number> }> {
  let interested: Title[] = [];
  const counts: Record<string, number> = {};
  if (useFires) {
    // 🔥 votes on upcoming titles (migration 0038), this week first.
    const rows = await listMostFired(limit);
    for (const r of rows) counts[r.title_id] = Number(r.total);
    interested = await listTitlesByIdsInOrder(rows.map((r) => r.title_id));
  } else
    try {
      const rows = await queryRows<{ title_id: string; interested: number }>(
        buildMostInterestedIdsQuery({
          // Upcoming titles only: interest is about what hasn't come out yet.
          statuses: ["upcoming"],
          limit,
          excludeFormats: PROMO_FORMATS,
          isDevMode: isDevUnpublishedMode(),
        })
      );
      for (const r of rows) counts[r.title_id] = Number(r.interested);
      interested = await listTitlesByIdsInOrder(rows.map((r) => r.title_id));
    } catch (err) {
      logger.warn("catalog", "Most interested row unavailable", err);
    }
  if (interested.length >= limit) {
    return { items: interested.slice(0, limit), counts };
  }
  const fill = await listCatalogRow({
    statuses: ["upcoming"],
    sort: "popular",
    limit: Math.min(limit + interested.length, 48),
  });
  const seen = new Set(interested.map((t) => t.id));
  const items = [...interested, ...fill.filter((t) => !seen.has(t.id))].slice(
    0,
    limit
  );
  return { items, counts };
}

export interface StreamingRow {
  platform: string;
  /** Visible titles on this service in the catalog. */
  total: number;
  items: Title[];
}

/**
 * Home "Watch on ..." rows: the services with the most visible titles (at
 * least 6), each with its most popular titles. Data-driven, so a service
 * appears as soon as imports give it enough titles. Fails soft to [].
 */
export async function listStreamingRows(
  platforms = 3,
  perRow = 12
): Promise<StreamingRow[]> {
  try {
    const isDevMode = isDevUnpublishedMode();
    const top = await queryRows<{ platform_name: string; titles: number }>(
      buildTopPlatformsQuery({ limit: platforms, minTitles: 6, isDevMode })
    );
    return await Promise.all(
      top.map(async (p) => {
        const ids = await queryRows<{ title_id: string }>(
          buildPlatformTitleIdsQuery({
            platform: p.platform_name,
            limit: perRow,
            isDevMode,
          })
        );
        return {
          platform: p.platform_name,
          total: Number(p.titles),
          items: await listTitlesByIdsInOrder(ids.map((r) => r.title_id)),
        };
      })
    );
  } catch (err) {
    logger.warn("catalog", "Streaming rows unavailable", err);
    return [];
  }
}

/**
 * Admin Growth: the most viewed titles over the Trending window, with their
 * view counts. Views only, no fill. Fails soft to an empty list.
 */
export async function listMostViewedTitles(
  limit = 10
): Promise<Array<{ title: Title; views: number }>> {
  try {
    const rows = await queryRows<{ title_id: string; views: number }>(
      buildTrendingIdsQuery({
        limit,
        isDevMode: isDevUnpublishedMode(),
      })
    );
    // The trending query also scores favourites and ratings; keep viewed ones.
    const viewedRows = rows.filter((r) => Number(r.views) > 0);
    const titles = await listTitlesByIdsInOrder(
      viewedRows.map((r) => r.title_id)
    );
    const views = new Map(viewedRows.map((r) => [r.title_id, Number(r.views)]));
    return titles.map((title) => ({ title, views: views.get(title.id) ?? 0 }));
  } catch (err) {
    logger.warn("catalog", "Most viewed titles unavailable", err);
    return [];
  }
}

/**
 * List recently added / updated titles
 */
export async function listRecent(
  type?: MediaType,
  limit: number = 10
): Promise<Title[]> {
  const publishCond = getPublishableCondition();
  const conditions = [];
  if (publishCond) conditions.push(publishCond);
  if (type) conditions.push(eq(schema.titles.type, type));

  const rows = await db
    .select()
    .from(schema.titles)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.titles.createdAt), asc(schema.titles.id))
    .limit(limit);

  if (rows.length === 0) return [];

  const titleIds = rows.map((r) => r.id);
  const relationsMap = await fetchTitleRelations(titleIds);

  return rows.map((r) => mapRowToTitle(r, relationsMap.get(r.id)));
}

/**
 * Cursor Pagination for Catalog Browse
 * Uses (sourcePopularityRank, id) or (createdAt, id) or (title, id) without SQL OFFSET.
 */
export interface BrowseFilters {
  q?: string;
  type?: MediaType;
  genre?: string | string[];
  sort?: "latest" | "title" | "popularity";
  cursor?: string;
  limit?: number;
}

export interface BrowseResult {
  items: Title[];
  nextCursor: string | null;
  totalCount: number;
}

interface CursorPayload {
  val: string | number;
  id: string;
}

function decodeCursor(cursorStr?: string): CursorPayload | null {
  if (!cursorStr) return null;
  try {
    const json = Buffer.from(cursorStr, "base64url").toString("utf-8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
}

export async function browseTitles(
  filters: BrowseFilters
): Promise<BrowseResult> {
  const limit = Math.min(filters.limit ?? 25, 50);
  const sort = filters.sort ?? "latest";
  const publishCond = getPublishableCondition();

  const conditions = [];
  if (publishCond) conditions.push(publishCond);
  if (filters.type) conditions.push(eq(schema.titles.type, filters.type));

  if (filters.q && filters.q.trim().length > 0) {
    const searchPattern = `%${filters.q.trim().toLowerCase()}%`;
    conditions.push(
      sql`(lower(${schema.titles.title}) LIKE ${searchPattern} OR ${schema.titles.normalizedTitle} LIKE ${searchPattern} OR lower(coalesce(${schema.titles.titleEnglish}, '')) LIKE ${searchPattern})`
    );
  }

  // Multi-genre / single-genre filter support
  let genreSlugs: string[] = [];
  if (Array.isArray(filters.genre)) {
    genreSlugs = filters.genre
      .map((g) => g.toLowerCase().trim())
      .filter(Boolean);
  } else if (typeof filters.genre === "string" && filters.genre !== "all") {
    genreSlugs = filters.genre
      .split(",")
      .map((g) => g.toLowerCase().trim())
      .filter(Boolean);
  }

  if (genreSlugs.length > 0) {
    const matched = await db
      .select({ titleId: schema.titleGenres.titleId })
      .from(schema.titleGenres)
      .innerJoin(
        schema.genres,
        eq(schema.titleGenres.genreId, schema.genres.id)
      )
      .where(inArray(schema.genres.slug, genreSlugs));

    const genreTitleIds = Array.from(new Set(matched.map((m) => m.titleId)));
    if (genreTitleIds.length === 0) {
      return { items: [], nextCursor: null, totalCount: 0 };
    }
    conditions.push(inArray(schema.titles.id, genreTitleIds));
  }

  // Count total matches
  const [countRes] = await db
    .select({ total: count() })
    .from(schema.titles)
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const totalCount = Number(countRes?.total ?? 0);

  // Handle Cursor Comparison
  const cursor = decodeCursor(filters.cursor);
  if (cursor) {
    if (sort === "popularity") {
      const rankVal = Number(cursor.val);
      conditions.push(
        sql`(${schema.titles.sourcePopularityRank} > ${rankVal} OR (${schema.titles.sourcePopularityRank} = ${rankVal} AND ${schema.titles.id} > ${cursor.id}))`
      );
    } else if (sort === "latest") {
      const dateVal = String(cursor.val);
      conditions.push(
        sql`(${schema.titles.createdAt} < ${dateVal}::timestamptz OR (${schema.titles.createdAt} = ${dateVal}::timestamptz AND ${schema.titles.id} > ${cursor.id}))`
      );
    } else if (sort === "title") {
      const titleVal = String(cursor.val);
      conditions.push(
        sql`(${schema.titles.title} > ${titleVal} OR (${schema.titles.title} = ${titleVal} AND ${schema.titles.id} > ${cursor.id}))`
      );
    }
  }

  // Order By
  let orderByClause;
  if (sort === "popularity") {
    orderByClause = [
      sql`${rankedOrNull} ASC NULLS LAST`,
      asc(schema.titles.id),
    ];
  } else if (sort === "latest") {
    orderByClause = [desc(schema.titles.createdAt), asc(schema.titles.id)];
  } else {
    orderByClause = [asc(schema.titles.title), asc(schema.titles.id)];
  }

  // Query limit + 1 to check if there is a next page
  const rows = await db
    .select()
    .from(schema.titles)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(...orderByClause)
    .limit(limit + 1);

  const hasNextPage = rows.length > limit;
  const pageRows = hasNextPage ? rows.slice(0, limit) : rows;

  let nextCursor: string | null = null;
  if (hasNextPage && pageRows.length > 0) {
    const lastRow = pageRows[pageRows.length - 1];
    let val: string | number = lastRow.id;
    if (sort === "popularity") {
      val = lastRow.sourcePopularityRank ?? 999999;
    } else if (sort === "latest") {
      val = lastRow.createdAt.toISOString();
    } else if (sort === "title") {
      val = lastRow.title;
    }
    nextCursor = encodeCursor({ val, id: lastRow.id });
  }

  if (pageRows.length === 0) {
    return { items: [], nextCursor: null, totalCount };
  }

  const titleIds = pageRows.map((r) => r.id);
  const relationsMap = await fetchTitleRelations(titleIds);

  const items = pageRows.map((r) => mapRowToTitle(r, relationsMap.get(r.id)));

  return {
    items,
    nextCursor,
    totalCount,
  };
}

/**
 * Get all available genres with title counts
 */
export async function getGenres(): Promise<
  Array<{ id: string; slug: string; name: string; count: number }>
> {
  const rows = await db
    .select({
      id: schema.genres.id,
      slug: schema.genres.slug,
      name: schema.genres.name,
      count: count(schema.titleGenres.titleId),
    })
    .from(schema.genres)
    .leftJoin(
      schema.titleGenres,
      eq(schema.genres.id, schema.titleGenres.genreId)
    )
    // Award Winning is a tag, not a genre: keep it out of filters.
    .where(notInArray(schema.genres.slug, [...EXCLUDED_GENRE_SLUGS]))
    .groupBy(schema.genres.id, schema.genres.slug, schema.genres.name)
    .orderBy(desc(count(schema.titleGenres.titleId)), asc(schema.genres.name));

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    count: Number(r.count),
  }));
}

/**
 * Get related titles based on shared primary genre + same type
 * PLACEHOLDER HEURISTIC: Matches on primary genre + same media type, ordered by year desc.
 * To be replaced with full recommendation engine in Phase 7.
 */
export async function getRelatedTitles(
  titleId: string,
  limit: number = 6
): Promise<Title[]> {
  const [targetTitle] = await db
    .select({
      id: schema.titles.id,
      type: schema.titles.type,
    })
    .from(schema.titles)
    .where(eq(schema.titles.id, titleId))
    .limit(1);

  if (!targetTitle) return [];

  // Find primary genre (first genre linked)
  const targetGenres = await db
    .select({ genreId: schema.titleGenres.genreId })
    .from(schema.titleGenres)
    .where(eq(schema.titleGenres.titleId, titleId))
    .limit(1);

  const publishCond = getPublishableCondition();
  const conditions = [
    sql`${schema.titles.id} != ${titleId}`,
    eq(schema.titles.type, targetTitle.type),
  ];
  if (publishCond) conditions.push(publishCond);

  let relatedRows: Array<typeof schema.titles.$inferSelect> = [];

  if (targetGenres.length > 0) {
    const primaryGenreId = targetGenres[0].genreId;
    relatedRows = await db
      .select({
        id: schema.titles.id,
        slug: schema.titles.slug,
        type: schema.titles.type,
        title: schema.titles.title,
        titleEnglish: schema.titles.titleEnglish,
        titleNative: schema.titles.titleNative,
        normalizedTitle: schema.titles.normalizedTitle,
        year: schema.titles.year,
        season: schema.titles.season,
        format: schema.titles.format,
        status: schema.titles.status,
        episodes: schema.titles.episodes,
        chapters: schema.titles.chapters,
        volumes: schema.titles.volumes,
        durationMinutes: schema.titles.durationMinutes,
        countryOfOrigin: schema.titles.countryOfOrigin,
        ageRating: schema.titles.ageRating,
        synopsis: schema.titles.synopsis,
        synopsisSource: schema.titles.synopsisSource,
        coverSourceUrl: schema.titles.coverSourceUrl,
        sourcePopularityRank: schema.titles.sourcePopularityRank,
        primarySource: schema.titles.primarySource,
        isPublishable: schema.titles.isPublishable,
        trailerYoutubeId: schema.titles.trailerYoutubeId,
        trailerFirstSeenAt: schema.titles.trailerFirstSeenAt,
        isAdminLocked: schema.titles.isAdminLocked,
        createdAt: schema.titles.createdAt,
        updatedAt: schema.titles.updatedAt,
      })
      .from(schema.titleGenres)
      .innerJoin(
        schema.titles,
        eq(schema.titleGenres.titleId, schema.titles.id)
      )
      .where(and(eq(schema.titleGenres.genreId, primaryGenreId), ...conditions))
      .orderBy(desc(schema.titles.year), desc(schema.titles.createdAt))
      .limit(limit);
  }

  // Fallback: If no titles share primary genre, grab titles of same type
  if (relatedRows.length === 0) {
    relatedRows = await db
      .select()
      .from(schema.titles)
      .where(and(...conditions))
      .orderBy(desc(schema.titles.year), desc(schema.titles.createdAt))
      .limit(limit);
  }

  if (relatedRows.length === 0) return [];

  const titleIds = relatedRows.map((r) => r.id);
  const relationsMap = await fetchTitleRelations(titleIds);
  return relatedRows.map((r) => mapRowToTitle(r, relationsMap.get(r.id)));
}

/**
 * List titles with official YouTube trailers
 * Filtered by trailer_youtube_id IS NOT NULL, rights-gated, and cursor-paginated
 */
export interface TrailersFilters {
  cursor?: string;
  type?: MediaType;
  limit?: number;
}

export interface TrailersResult {
  items: Title[];
  nextCursor: string | null;
  totalCount: number;
}

export async function listTitlesWithTrailers(
  filters: TrailersFilters = {}
): Promise<TrailersResult> {
  const limit = Math.min(filters.limit ?? 20, 50);
  const publishCond = getPublishableCondition();

  const conditions = [sql`${schema.titles.trailerYoutubeId} IS NOT NULL`];
  if (publishCond) conditions.push(publishCond);
  if (filters.type) conditions.push(eq(schema.titles.type, filters.type));

  const [{ total }] = await db
    .select({ total: count() })
    .from(schema.titles)
    .where(and(...conditions));

  const cursor = decodeCursor(filters.cursor);
  if (cursor) {
    const cursorDate = new Date(cursor.val);
    conditions.push(
      sql`(${schema.titles.updatedAt}, ${schema.titles.id}) < (${cursorDate.toISOString()}::timestamptz, ${cursor.id}::uuid)`
    );
  }

  const rows = await db
    .select()
    .from(schema.titles)
    .where(and(...conditions))
    .orderBy(desc(schema.titles.updatedAt), desc(schema.titles.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;

  let nextCursor: string | null = null;
  if (hasMore && pageRows.length > 0) {
    const last = pageRows[pageRows.length - 1];
    nextCursor = encodeCursor({
      val: last.updatedAt.toISOString(),
      id: last.id,
    });
  }

  if (pageRows.length === 0) {
    return { items: [], nextCursor: null, totalCount: total };
  }

  const titleIds = pageRows.map((r) => r.id);
  const relationsMap = await fetchTitleRelations(titleIds);

  const items = pageRows.map((r) => mapRowToTitle(r, relationsMap.get(r.id)));

  return {
    items,
    nextCursor,
    totalCount: total,
  };
}

/**
 * List titles with trailers discovered within the last 30 days
 * (Honest signal: When first recorded/seen by Kanon Light)
 */
export async function listNewReleaseTrailers(
  type?: MediaType,
  limit = 10
): Promise<Title[]> {
  const publishCond = getPublishableCondition();
  const conditions = [
    sql`${schema.titles.trailerYoutubeId} IS NOT NULL`,
    sql`COALESCE(${schema.titles.trailerFirstSeenAt}, ${schema.titles.createdAt}) >= now() - interval '30 days'`,
  ];
  if (publishCond) conditions.push(publishCond);
  if (type) conditions.push(eq(schema.titles.type, type));

  const rows = await db
    .select()
    .from(schema.titles)
    .where(and(...conditions))
    .orderBy(
      desc(
        sql`COALESCE(${schema.titles.trailerFirstSeenAt}, ${schema.titles.createdAt})`
      ),
      desc(schema.titles.id)
    )
    .limit(limit);

  if (rows.length === 0) return [];

  const titleIds = rows.map((r) => r.id);
  const relationsMap = await fetchTitleRelations(titleIds);
  return rows.map((r) => mapRowToTitle(r, relationsMap.get(r.id)));
}

/**
 * Returns whether a user has favorited a specific title.
 */
export async function getUserTitleFavorite(
  titleId: string,
  userId?: string | null
): Promise<boolean> {
  if (!userId) return false;
  try {
    const [row] = await db
      .select({ id: schema.titleFavorites.id })
      .from(schema.titleFavorites)
      .where(
        and(
          eq(schema.titleFavorites.titleId, titleId),
          eq(schema.titleFavorites.userId, userId)
        )
      )
      .limit(1);
    return Boolean(row);
  } catch {
    return false;
  }
}

/**
 * Returns the count of active (non-suspended) users who favorited this title.
 */
export async function getTitleFavoritesCount(titleId: string): Promise<number> {
  try {
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.titleFavorites)
      .innerJoin(
        schema.profiles,
        eq(schema.titleFavorites.userId, schema.profiles.id)
      )
      .where(
        and(
          eq(schema.titleFavorites.titleId, titleId),
          eq(schema.profiles.isSuspended, false)
        )
      );

    return row?.count ?? 0;
  } catch (err) {
    logger.error("getTitleFavoritesCount error", err);
    return 0;
  }
}

/**
 * "If you liked this" for a title page: same type, most shared genres, best
 * community score (see buildRecommendationsQuery). Fails soft to [].
 */
export async function getRecommendations(
  titleId: string,
  options: { limit?: number; excludeIds?: string[] } = {}
): Promise<Title[]> {
  try {
    const rows = await queryRows<{ title_id: string }>(
      buildRecommendationsQuery({
        titleId,
        limit: options.limit ?? 12,
        isDevMode: isDevUnpublishedMode(),
        excludeIds: options.excludeIds,
      })
    );
    return await listTitlesByIdsInOrder(rows.map((r) => r.title_id));
  } catch (error) {
    logger.warn("catalog", "Recommendations unavailable", error);
    return [];
  }
}

/**
 * The title's place in this week's trending list for its type (1-based), or
 * null outside the top 48 or without any trending signal. Fails soft.
 */
export async function getTrendingRank(
  titleId: string,
  type: MediaType
): Promise<number | null> {
  try {
    const rows = await queryRows<{ title_id: string; score: number }>(
      buildTrendingIdsQuery({
        limit: 48,
        types: [type],
        excludeStatuses: ["upcoming"],
        isDevMode: isDevUnpublishedMode(),
      })
    );
    const index = rows.findIndex(
      (r) => r.title_id === titleId && Number(r.score) > 0
    );
    return index >= 0 ? index + 1 : null;
  } catch (error) {
    logger.warn("catalog", "Trending rank unavailable", error);
    return null;
  }
}
