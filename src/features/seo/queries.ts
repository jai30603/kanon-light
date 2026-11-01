import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, or, desc, sql } from "drizzle-orm";
import { buildCollectionVisibilityCondition } from "@/features/collections/visibility";
import type { MetadataRoute } from "next";

export const MAX_SITEMAP_CHUNK_SIZE = 5000;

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
 * Query builder for titles eligible for sitemap.
 */
export function buildSitemapTitlesQuery(
  limit = MAX_SITEMAP_CHUNK_SIZE,
  offset = 0
) {
  return db
    .select({
      slug: schema.titles.slug,
      updatedAt: schema.titles.updatedAt,
      createdAt: schema.titles.createdAt,
    })
    .from(schema.titles)
    .where(eq(schema.titles.isPublishable, true))
    .orderBy(desc(schema.titles.updatedAt))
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

/**
 * Query builder for collections eligible for sitemap.
 * Enforces all 5 public directory rules via buildCollectionVisibilityCondition.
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
    .orderBy(desc(schema.collections.updatedAt))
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

/**
 * Query builder for user profiles eligible for sitemap.
 * Only public, non-suspended profiles that have non-empty content
 * (library items, reviews, or public collections) are eligible.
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
    .orderBy(desc(schema.profiles.updatedAt))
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
