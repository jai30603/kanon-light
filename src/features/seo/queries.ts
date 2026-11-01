import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, or, desc, sql } from "drizzle-orm";
import { buildCollectionVisibilityCondition } from "@/features/collections/visibility";
import { buildReviewVisibilityCondition } from "@/features/reviews/visibility";
import { buildPostVisibilityCondition } from "@/features/feed/visibility";
import { MIN_INDEXABLE_REVIEW_CHARS, MIN_INDEXABLE_POST_CHARS } from "./rules";
import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";

export const MAX_SITEMAP_CHUNK_SIZE = 5000;

export interface SitemapChunkDescriptor {
  id: number;
  type: "static" | "titles" | "collections" | "profiles" | "reviews" | "posts";
  pageIndex: number;
  offset: number;
  limit: number;
}

/**
 * Calculates page chunks for a given entity count and chunk size.
 */
export function calculateChunksForType(
  count: number,
  chunkSize = MAX_SITEMAP_CHUNK_SIZE
): Array<{ pageIndex: number; offset: number; limit: number }> {
  if (count <= 0) return [];
  const numChunks = Math.ceil(count / chunkSize);
  const chunks: Array<{ pageIndex: number; offset: number; limit: number }> =
    [];
  for (let i = 0; i < numChunks; i++) {
    chunks.push({
      pageIndex: i,
      offset: i * chunkSize,
      limit: chunkSize,
    });
  }
  return chunks;
}

/**
 * Builds the deterministic sitemap chunk plan across static, titles, collections, profiles, reviews, and posts.
 * Chunk IDs are sequential 0, 1, 2...
 */
export function buildSitemapPlan(
  counts: {
    titles: number;
    collections: number;
    profiles: number;
    reviews?: number;
    posts?: number;
  },
  permalinksEnabled = true
): SitemapChunkDescriptor[] {
  const plan: SitemapChunkDescriptor[] = [];
  let currentId = 0;

  // Chunk 0: Always the static route chunk
  plan.push({
    id: currentId++,
    type: "static",
    pageIndex: 0,
    offset: 0,
    limit: MAX_SITEMAP_CHUNK_SIZE,
  });

  const titleChunks = calculateChunksForType(counts.titles);
  for (const c of titleChunks) {
    plan.push({
      id: currentId++,
      type: "titles",
      pageIndex: c.pageIndex,
      offset: c.offset,
      limit: c.limit,
    });
  }

  const collectionChunks = calculateChunksForType(counts.collections);
  for (const c of collectionChunks) {
    plan.push({
      id: currentId++,
      type: "collections",
      pageIndex: c.pageIndex,
      offset: c.offset,
      limit: c.limit,
    });
  }

  const profileChunks = calculateChunksForType(counts.profiles);
  for (const c of profileChunks) {
    plan.push({
      id: currentId++,
      type: "profiles",
      pageIndex: c.pageIndex,
      offset: c.offset,
      limit: c.limit,
    });
  }

  if (permalinksEnabled) {
    const reviewChunks = calculateChunksForType(counts.reviews ?? 0);
    for (const c of reviewChunks) {
      plan.push({
        id: currentId++,
        type: "reviews",
        pageIndex: c.pageIndex,
        offset: c.offset,
        limit: c.limit,
      });
    }

    const postChunks = calculateChunksForType(counts.posts ?? 0);
    for (const c of postChunks) {
      plan.push({
        id: currentId++,
        type: "posts",
        pageIndex: c.pageIndex,
        offset: c.offset,
        limit: c.limit,
      });
    }
  }

  return plan;
}

/**
 * Returns static routes for the primary sitemap chunk.
 */
export function getSitemapStaticRoutes(siteUrl: string): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    {
      url: `${siteUrl}`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/browse`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/collections`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/kanongram`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.8,
    },
  ];
}

/**
 * Query builder for counting titles eligible for sitemap.
 */
export function buildSitemapTitlesCountQuery() {
  return db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.titles)
    .where(eq(schema.titles.isPublishable, true));
}

/**
 * Query builder for counting collections eligible for sitemap.
 */
export function buildSitemapCollectionsCountQuery() {
  const condition = buildCollectionVisibilityCondition({
    viewerId: null,
    viewerIsAdmin: false,
    requireDirectoryPublic: true,
  });

  return db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.collections)
    .innerJoin(
      schema.profiles,
      eq(schema.collections.userId, schema.profiles.id)
    )
    .where(and(condition, eq(schema.profiles.searchIndexingOptOut, false)));
}

/**
 * Query builder for counting profiles eligible for sitemap.
 */
export function buildSitemapProfilesCountQuery() {
  const hasContentCondition = or(
    sql`EXISTS (SELECT 1 FROM ${schema.libraryEntries} le WHERE le.user_id = ${schema.profiles.id})`,
    sql`EXISTS (SELECT 1 FROM ${schema.reviews} r WHERE r.user_id = ${schema.profiles.id})`,
    sql`EXISTS (SELECT 1 FROM ${schema.collections} c WHERE c.user_id = ${schema.profiles.id} AND c.is_public = true AND c.directory_unlisted = false AND c.admin_hidden_from_directory = false)`
  );

  return db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.profiles)
    .where(
      and(
        eq(schema.profiles.isPrivate, false),
        eq(schema.profiles.isSuspended, false),
        eq(schema.profiles.searchIndexingOptOut, false),
        hasContentCondition
      )
    );
}

/**
 * Query builder for counting reviews eligible for sitemap.
 * Only non-spoiler reviews with length >= 150 chars on publishable titles
 * owned by public, non-suspended, non-opted-out users are eligible.
 */
export function buildSitemapReviewsCountQuery() {
  const authorCondition = and(
    buildReviewVisibilityCondition({ viewerId: null }),
    eq(schema.profiles.searchIndexingOptOut, false)
  );

  return db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.reviews)
    .innerJoin(schema.profiles, eq(schema.reviews.userId, schema.profiles.id))
    .innerJoin(schema.titles, eq(schema.reviews.titleId, schema.titles.id))
    .where(
      and(
        authorCondition,
        eq(schema.titles.isPublishable, true),
        eq(schema.reviews.containsSpoilers, false),
        sql`char_length(${schema.reviews.body}) >= ${MIN_INDEXABLE_REVIEW_CHARS}`
      )
    );
}

/**
 * Query builder for counting posts eligible for sitemap.
 * Text posts (length >= 200 chars) or posts sharing publishable/valid entities
 * owned by public, non-suspended, non-opted-out users are eligible.
 */
export function buildSitemapPostsCountQuery() {
  const authorCondition = and(
    buildPostVisibilityCondition({ viewerId: null }),
    eq(schema.profiles.searchIndexingOptOut, false)
  );

  const payloadCondition = or(
    and(
      eq(schema.posts.postType, "text_post"),
      sql`char_length(${schema.posts.body}) >= ${MIN_INDEXABLE_POST_CHARS}`
    ),
    and(
      eq(schema.posts.postType, "verdict_share"),
      sql`EXISTS (
        SELECT 1 FROM ${schema.titles} t
        WHERE t.id = ${schema.posts.sharedTitleId}
          AND t.is_publishable = true
      )`
    ),
    and(
      eq(schema.posts.postType, "review"),
      sql`EXISTS (
        SELECT 1 FROM ${schema.reviews} r
        INNER JOIN ${schema.titles} t ON t.id = r.title_id
        WHERE r.id = ${schema.posts.reviewId}
          AND r.contains_spoilers = false
          AND char_length(r.body) >= ${MIN_INDEXABLE_REVIEW_CHARS}
          AND t.is_publishable = true
      )`
    ),
    and(
      eq(schema.posts.postType, "collection_share"),
      sql`EXISTS (
        SELECT 1 FROM ${schema.collections} c
        WHERE c.id = ${schema.posts.collectionId}
          AND c.is_public = true
          AND c.directory_unlisted = false
          AND c.admin_hidden_from_directory = false
      )`
    )
  );

  return db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.posts)
    .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
    .where(and(authorCondition, payloadCondition));
}

/**
 * Fetches real count of eligible entities for sitemap chunk derivation.
 */
export async function getSitemapCounts(): Promise<{
  titles: number;
  collections: number;
  profiles: number;
  reviews: number;
  posts: number;
}> {
  const [[titleRow], [collectionRow], [profileRow], [reviewRow], [postRow]] =
    await Promise.all([
      buildSitemapTitlesCountQuery(),
      buildSitemapCollectionsCountQuery(),
      buildSitemapProfilesCountQuery(),
      buildSitemapReviewsCountQuery(),
      buildSitemapPostsCountQuery(),
    ]);

  return {
    titles: Number(titleRow?.count ?? 0),
    collections: Number(collectionRow?.count ?? 0),
    profiles: Number(profileRow?.count ?? 0),
    reviews: Number(reviewRow?.count ?? 0),
    posts: Number(postRow?.count ?? 0),
  };
}

const getCachedSitemapCountsInternal = unstable_cache(
  async () => getSitemapCounts(),
  ["sitemap_counts_cache"],
  {
    revalidate: 3600,
    tags: ["sitemap-counts"],
  }
);

export async function getSitemapCountsCached(): Promise<{
  titles: number;
  collections: number;
  profiles: number;
  reviews: number;
  posts: number;
}> {
  if (process.env.NODE_ENV === "test") {
    return getSitemapCounts();
  }
  try {
    return await getCachedSitemapCountsInternal();
  } catch {
    return getSitemapCounts();
  }
}

/**
 * Query builder for titles eligible for sitemap.
 * Uses deterministic total ordering (updated_at DESC, id DESC).
 */
export function buildSitemapTitlesQuery(
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
) {
  return db
    .select({
      id: schema.titles.id,
      slug: schema.titles.slug,
      updatedAt: schema.titles.updatedAt,
      createdAt: schema.titles.createdAt,
    })
    .from(schema.titles)
    .where(eq(schema.titles.isPublishable, true))
    .orderBy(desc(schema.titles.updatedAt), desc(schema.titles.id))
    .limit(limit)
    .offset(offset);
}

/**
 * Fetches titles eligible for sitemap.
 */
export async function getSitemapTitles(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  const rows = await buildSitemapTitlesQuery(limit, offset);
  return rows.map((row) => ({
    url: `${siteUrl}/title/${row.slug}`,
    lastModified: row.updatedAt || row.createdAt,
    changeFrequency: "weekly",
    priority: 0.7,
  }));
}

const getCachedSitemapTitlesInternal = unstable_cache(
  async (siteUrl: string, limit: number, offset: number) =>
    getSitemapTitles(siteUrl, limit, offset),
  ["sitemap_titles_chunk_cache"],
  {
    revalidate: 3600,
    tags: ["sitemap-titles"],
  }
);

export async function getCachedSitemapTitles(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  if (process.env.NODE_ENV === "test") {
    return getSitemapTitles(siteUrl, limit, offset);
  }
  try {
    return await getCachedSitemapTitlesInternal(siteUrl, limit, offset);
  } catch {
    return getSitemapTitles(siteUrl, limit, offset);
  }
}

/**
 * Query builder for collections eligible for sitemap.
 * Enforces all 5 public directory rules via buildCollectionVisibilityCondition.
 * Uses deterministic total ordering (updated_at DESC, id DESC).
 */
export function buildSitemapCollectionsQuery(
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
) {
  const condition = buildCollectionVisibilityCondition({
    viewerId: null,
    viewerIsAdmin: false,
    requireDirectoryPublic: true,
  });

  return db
    .select({
      id: schema.collections.id,
      updatedAt: schema.collections.updatedAt,
      createdAt: schema.collections.createdAt,
    })
    .from(schema.collections)
    .innerJoin(
      schema.profiles,
      eq(schema.collections.userId, schema.profiles.id)
    )
    .where(and(condition, eq(schema.profiles.searchIndexingOptOut, false)))
    .orderBy(desc(schema.collections.updatedAt), desc(schema.collections.id))
    .limit(limit)
    .offset(offset);
}

/**
 * Fetches collections eligible for sitemap.
 */
export async function getSitemapCollections(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  const rows = await buildSitemapCollectionsQuery(limit, offset);
  return rows.map((row) => ({
    url: `${siteUrl}/collections/${row.id}`,
    lastModified: row.updatedAt || row.createdAt,
    changeFrequency: "weekly",
    priority: 0.6,
  }));
}

const getCachedSitemapCollectionsInternal = unstable_cache(
  async (siteUrl: string, limit: number, offset: number) =>
    getSitemapCollections(siteUrl, limit, offset),
  ["sitemap_collections_chunk_cache"],
  {
    revalidate: 3600,
    tags: ["sitemap-collections"],
  }
);

export async function getCachedSitemapCollections(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  if (process.env.NODE_ENV === "test") {
    return getSitemapCollections(siteUrl, limit, offset);
  }
  try {
    return await getCachedSitemapCollectionsInternal(siteUrl, limit, offset);
  } catch {
    return getSitemapCollections(siteUrl, limit, offset);
  }
}

/**
 * Query builder for user profiles eligible for sitemap.
 * Only public, non-suspended profiles that have non-empty content
 * (library items, reviews, or public collections) are eligible.
 * Uses deterministic total ordering (updated_at DESC, id DESC).
 */
export function buildSitemapProfilesQuery(
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
) {
  const hasContentCondition = or(
    sql`EXISTS (SELECT 1 FROM ${schema.libraryEntries} le WHERE le.user_id = ${schema.profiles.id})`,
    sql`EXISTS (SELECT 1 FROM ${schema.reviews} r WHERE r.user_id = ${schema.profiles.id})`,
    sql`EXISTS (SELECT 1 FROM ${schema.collections} c WHERE c.user_id = ${schema.profiles.id} AND c.is_public = true AND c.directory_unlisted = false AND c.admin_hidden_from_directory = false)`
  );

  return db
    .select({
      id: schema.profiles.id,
      username: schema.profiles.username,
      updatedAt: schema.profiles.updatedAt,
      createdAt: schema.profiles.createdAt,
    })
    .from(schema.profiles)
    .where(
      and(
        eq(schema.profiles.isPrivate, false),
        eq(schema.profiles.isSuspended, false),
        eq(schema.profiles.searchIndexingOptOut, false),
        hasContentCondition
      )
    )
    .orderBy(desc(schema.profiles.updatedAt), desc(schema.profiles.id))
    .limit(limit)
    .offset(offset);
}

/**
 * Fetches user profiles eligible for sitemap.
 */
export async function getSitemapProfiles(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  const rows = await buildSitemapProfilesQuery(limit, offset);
  return rows.map((row) => ({
    url: `${siteUrl}/u/${row.username}`,
    lastModified: row.updatedAt || row.createdAt,
    changeFrequency: "weekly",
    priority: 0.5,
  }));
}

const getCachedSitemapProfilesInternal = unstable_cache(
  async (siteUrl: string, limit: number, offset: number) =>
    getSitemapProfiles(siteUrl, limit, offset),
  ["sitemap_profiles_chunk_cache"],
  {
    revalidate: 3600,
    tags: ["sitemap-profiles"],
  }
);

export async function getCachedSitemapProfiles(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  if (process.env.NODE_ENV === "test") {
    return getSitemapProfiles(siteUrl, limit, offset);
  }
  try {
    return await getCachedSitemapProfilesInternal(siteUrl, limit, offset);
  } catch {
    return getSitemapProfiles(siteUrl, limit, offset);
  }
}

/**
 * Query builder for reviews eligible for sitemap.
 * Uses deterministic total ordering (updated_at DESC, id DESC).
 */
export function buildSitemapReviewsQuery(
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
) {
  const authorCondition = and(
    buildReviewVisibilityCondition({ viewerId: null }),
    eq(schema.profiles.searchIndexingOptOut, false)
  );

  return db
    .select({
      id: schema.reviews.id,
      updatedAt: schema.reviews.updatedAt,
      createdAt: schema.reviews.createdAt,
    })
    .from(schema.reviews)
    .innerJoin(schema.profiles, eq(schema.reviews.userId, schema.profiles.id))
    .innerJoin(schema.titles, eq(schema.reviews.titleId, schema.titles.id))
    .where(
      and(
        authorCondition,
        eq(schema.titles.isPublishable, true),
        eq(schema.reviews.containsSpoilers, false),
        sql`char_length(${schema.reviews.body}) >= ${MIN_INDEXABLE_REVIEW_CHARS}`
      )
    )
    .orderBy(desc(schema.reviews.updatedAt), desc(schema.reviews.id))
    .limit(limit)
    .offset(offset);
}

/**
 * Fetches reviews eligible for sitemap.
 */
export async function getSitemapReviews(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  const rows = await buildSitemapReviewsQuery(limit, offset);
  return rows.map((row) => ({
    url: `${siteUrl}/review/${row.id}`,
    lastModified: row.updatedAt || row.createdAt,
    changeFrequency: "weekly",
    priority: 0.6,
  }));
}

const getCachedSitemapReviewsInternal = unstable_cache(
  async (siteUrl: string, limit: number, offset: number) =>
    getSitemapReviews(siteUrl, limit, offset),
  ["sitemap_reviews_chunk_cache"],
  {
    revalidate: 3600,
    tags: ["sitemap-reviews"],
  }
);

export async function getCachedSitemapReviews(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  if (process.env.NODE_ENV === "test") {
    return getSitemapReviews(siteUrl, limit, offset);
  }
  try {
    return await getCachedSitemapReviewsInternal(siteUrl, limit, offset);
  } catch {
    return getSitemapReviews(siteUrl, limit, offset);
  }
}

/**
 * Query builder for posts eligible for sitemap.
 * Uses deterministic total ordering (created_at DESC, id DESC).
 */
export function buildSitemapPostsQuery(
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
) {
  const authorCondition = and(
    buildPostVisibilityCondition({ viewerId: null }),
    eq(schema.profiles.searchIndexingOptOut, false)
  );

  const payloadCondition = or(
    and(
      eq(schema.posts.postType, "text_post"),
      sql`char_length(${schema.posts.body}) >= ${MIN_INDEXABLE_POST_CHARS}`
    ),
    and(
      eq(schema.posts.postType, "verdict_share"),
      sql`EXISTS (
        SELECT 1 FROM ${schema.titles} t
        WHERE t.id = ${schema.posts.sharedTitleId}
          AND t.is_publishable = true
      )`
    ),
    and(
      eq(schema.posts.postType, "review"),
      sql`EXISTS (
        SELECT 1 FROM ${schema.reviews} r
        INNER JOIN ${schema.titles} t ON t.id = r.title_id
        WHERE r.id = ${schema.posts.reviewId}
          AND r.contains_spoilers = false
          AND char_length(r.body) >= ${MIN_INDEXABLE_REVIEW_CHARS}
          AND t.is_publishable = true
      )`
    ),
    and(
      eq(schema.posts.postType, "collection_share"),
      sql`EXISTS (
        SELECT 1 FROM ${schema.collections} c
        WHERE c.id = ${schema.posts.collectionId}
          AND c.is_public = true
          AND c.directory_unlisted = false
          AND c.admin_hidden_from_directory = false
      )`
    )
  );

  return db
    .select({
      id: schema.posts.id,
      createdAt: schema.posts.createdAt,
    })
    .from(schema.posts)
    .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
    .where(and(authorCondition, payloadCondition))
    .orderBy(desc(schema.posts.createdAt), desc(schema.posts.id))
    .limit(limit)
    .offset(offset);
}

/**
 * Fetches posts eligible for sitemap.
 */
export async function getSitemapPosts(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  const rows = await buildSitemapPostsQuery(limit, offset);
  return rows.map((row) => ({
    url: `${siteUrl}/post/${row.id}`,
    lastModified: row.createdAt,
    changeFrequency: "weekly",
    priority: 0.5,
  }));
}

const getCachedSitemapPostsInternal = unstable_cache(
  async (siteUrl: string, limit: number, offset: number) =>
    getSitemapPosts(siteUrl, limit, offset),
  ["sitemap_posts_chunk_cache"],
  {
    revalidate: 3600,
    tags: ["sitemap-posts"],
  }
);

export async function getCachedSitemapPosts(
  siteUrl: string,
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
): Promise<MetadataRoute.Sitemap> {
  if (process.env.NODE_ENV === "test") {
    return getSitemapPosts(siteUrl, limit, offset);
  }
  try {
    return await getCachedSitemapPostsInternal(siteUrl, limit, offset);
  } catch {
    return getSitemapPosts(siteUrl, limit, offset);
  }
}
