import "server-only";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, asc, sql, inArray, count } from "drizzle-orm";
import type { Title, MediaType } from "@/lib/types";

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

function mapStatusToUi(status: string): "releasing" | "completed" | "upcoming" {
  if (status === "finished") return "completed";
  if (status === "ongoing") return "releasing";
  return "upcoming";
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

function formatMediaFormat(row: typeof schema.titles.$inferSelect): string {
  const epText = formatEpisodesOrChapters(row);
  if (row.type === "anime") {
    return `TV (${epText})`;
  }
  if (row.type === "manhwa") {
    return `Webtoon (${epText})`;
  }
  return `Manga (${epText})`;
}

export function mapRowToTitle(
  row: typeof schema.titles.$inferSelect,
  genres: string[] = [],
  studiosOrAuthors: string[] = []
): Title {
  const gradients = getDeterministicGradients(row.slug || row.id);

  return {
    id: row.id,
    slug: row.slug,
    type: row.type as MediaType,
    title: row.titleEnglish || row.title,
    nativeTitle: row.titleNative || row.title,
    year: row.year ?? 2024,
    format: formatMediaFormat(row),
    season: row.season
      ? `${row.season.charAt(0).toUpperCase() + row.season.slice(1)} ${row.year ?? ""}`.trim()
      : undefined,
    status: mapStatusToUi(row.status),
    synopsis: row.synopsis || "No synopsis available for this title.",
    genres: genres.length > 0 ? genres : ["Action", "Drama"],
    episodesOrChapters: formatEpisodesOrChapters(row),
    studiosOrAuthors:
      studiosOrAuthors.length > 0 ? studiosOrAuthors : ["Studio / Author"],
    score: 8.5,
    rank: row.sourcePopularityRank ?? 999,
    popularity: row.sourcePopularityRank ?? 1000,
    coverGradient: gradients.cover,
    backdropGradient: gradients.backdrop,
    verdictDistribution: {
      1: 5,
      2: 15,
      3: 45,
      4: 35,
    },
    totalReviews: 0,
    totalTracking: 0,
  };
}

/**
 * Fetch relations (genres, studios, authors) for a batch of title IDs
 */
async function fetchTitleRelations(titleIds: string[]) {
  if (titleIds.length === 0) {
    return {
      genresByTitle: new Map<string, string[]>(),
      creditsByTitle: new Map<string, string[]>(),
    };
  }

  const [genreRows, studioRows, peopleRows] = await Promise.all([
    db
      .select({
        titleId: schema.titleGenres.titleId,
        genreName: schema.genres.name,
      })
      .from(schema.titleGenres)
      .innerJoin(
        schema.genres,
        eq(schema.titleGenres.genreId, schema.genres.id)
      )
      .where(inArray(schema.titleGenres.titleId, titleIds)),

    db
      .select({
        titleId: schema.titleStudios.titleId,
        studioName: schema.studios.name,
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
  ]);

  const genresByTitle = new Map<string, string[]>();
  for (const r of genreRows) {
    const list = genresByTitle.get(r.titleId) || [];
    list.push(r.genreName);
    genresByTitle.set(r.titleId, list);
  }

  const creditsByTitle = new Map<string, string[]>();
  for (const r of studioRows) {
    const list = creditsByTitle.get(r.titleId) || [];
    list.push(r.studioName);
    creditsByTitle.set(r.titleId, list);
  }
  for (const r of peopleRows) {
    const list = creditsByTitle.get(r.titleId) || [];
    list.push(r.personName);
    creditsByTitle.set(r.titleId, list);
  }

  return { genresByTitle, creditsByTitle };
}

function getPublishableCondition() {
  if (isDevUnpublishedMode()) {
    return undefined;
  }
  return eq(schema.titles.isPublishable, true);
}

/**
 * Retrieve a title by unique slug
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

  const { genresByTitle, creditsByTitle } = await fetchTitleRelations([row.id]);
  const genres = genresByTitle.get(row.id) || [];
  const credits = creditsByTitle.get(row.id) || [];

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
    title: mapRowToTitle(row, genres, credits),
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
      asc(schema.titles.sourcePopularityRank),
      desc(schema.titles.year),
      desc(schema.titles.createdAt)
    )
    .limit(limit);

  if (rows.length === 0) return [];

  const titleIds = rows.map((r) => r.id);
  const { genresByTitle, creditsByTitle } = await fetchTitleRelations(titleIds);

  return rows.map((r) =>
    mapRowToTitle(
      r,
      genresByTitle.get(r.id) || [],
      creditsByTitle.get(r.id) || []
    )
  );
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
    .orderBy(desc(schema.titles.createdAt))
    .limit(limit);

  if (rows.length === 0) return [];

  const titleIds = rows.map((r) => r.id);
  const { genresByTitle, creditsByTitle } = await fetchTitleRelations(titleIds);

  return rows.map((r) =>
    mapRowToTitle(
      r,
      genresByTitle.get(r.id) || [],
      creditsByTitle.get(r.id) || []
    )
  );
}

/**
 * Cursor Pagination for Catalog Browse
 * Uses (sourcePopularityRank, id) or (createdAt, id) or (title, id) without SQL OFFSET.
 */
export interface BrowseFilters {
  type?: MediaType;
  genre?: string;
  sort?: "popularity" | "latest" | "title";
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
  const sort = filters.sort ?? "popularity";
  const publishCond = getPublishableCondition();

  const conditions = [];
  if (publishCond) conditions.push(publishCond);
  if (filters.type) conditions.push(eq(schema.titles.type, filters.type));

  // If genre filter is specified, join with title_genres
  let genreTitleIds: string[] | null = null;
  if (filters.genre && filters.genre !== "all") {
    const matched = await db
      .select({ titleId: schema.titleGenres.titleId })
      .from(schema.titleGenres)
      .innerJoin(
        schema.genres,
        eq(schema.titleGenres.genreId, schema.genres.id)
      )
      .where(eq(schema.genres.slug, filters.genre.toLowerCase()));

    genreTitleIds = matched.map((m) => m.titleId);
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
      asc(schema.titles.sourcePopularityRank),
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
  const { genresByTitle, creditsByTitle } = await fetchTitleRelations(titleIds);

  const items = pageRows.map((r) =>
    mapRowToTitle(
      r,
      genresByTitle.get(r.id) || [],
      creditsByTitle.get(r.id) || []
    )
  );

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
 * Get related titles based on shared genres
 */
export async function getRelatedTitles(
  titleId: string,
  limit: number = 6
): Promise<Title[]> {
  const genreIds = await db
    .select({ genreId: schema.titleGenres.genreId })
    .from(schema.titleGenres)
    .where(eq(schema.titleGenres.titleId, titleId));

  if (genreIds.length === 0) {
    return listTrending(undefined, limit);
  }

  const gIds = genreIds.map((g) => g.genreId);
  const publishCond = getPublishableCondition();

  const relatedRows = await db
    .select({ title: schema.titles })
    .from(schema.titleGenres)
    .innerJoin(schema.titles, eq(schema.titleGenres.titleId, schema.titles.id))
    .where(
      and(
        inArray(schema.titleGenres.genreId, gIds),
        sql`${schema.titles.id} != ${titleId}`,
        publishCond || undefined
      )
    )
    .groupBy(schema.titles.id)
    .orderBy(
      desc(count(schema.titleGenres.genreId)),
      asc(schema.titles.sourcePopularityRank)
    )
    .limit(limit);

  if (relatedRows.length === 0) return [];

  const rows = relatedRows.map((r) => r.title);
  const titleIds = rows.map((r) => r.id);
  const { genresByTitle, creditsByTitle } = await fetchTitleRelations(titleIds);

  return rows.map((r) =>
    mapRowToTitle(
      r,
      genresByTitle.get(r.id) || [],
      creditsByTitle.get(r.id) || []
    )
  );
}
