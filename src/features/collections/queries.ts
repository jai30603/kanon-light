import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, asc, count } from "drizzle-orm";
import { MediaType } from "@/lib/types";

export interface CollectionSummary {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  coverTitleId: string | null;
  coverTitleSlug: string | null;
  itemCount: number;
  commentCount?: number;
  commentsDisabled?: boolean;
  commentsAdminLocked?: boolean;
  createdAt: Date;
  updatedAt: Date;
  owner: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
  };
}

export interface CollectionItemDetail {
  id: string;
  titleId: string;
  position: number;
  addedAt: Date;
  title: {
    id: string;
    slug: string;
    title: string;
    type: MediaType;
    year: number | null;
    coverImageUrl?: string | null;
  };
}

export interface CollectionDetail extends CollectionSummary {
  items: CollectionItemDetail[];
}

/**
 * Get all public collections (or all collections if viewer is owner) for a user
 */
export async function getUserCollections(
  userId: string,
  viewerId?: string | null
): Promise<CollectionSummary[]> {
  const isOwner = viewerId === userId;

  const whereClause = isOwner
    ? eq(schema.collections.userId, userId)
    : and(
        eq(schema.collections.userId, userId),
        eq(schema.collections.isPublic, true)
      );

  const collectionsList = await db
    .select({
      id: schema.collections.id,
      userId: schema.collections.userId,
      name: schema.collections.name,
      description: schema.collections.description,
      isPublic: schema.collections.isPublic,
      coverTitleId: schema.collections.coverTitleId,
      coverTitleSlug: schema.titles.slug,
      createdAt: schema.collections.createdAt,
      updatedAt: schema.collections.updatedAt,
      ownerUsername: schema.profiles.username,
      ownerDisplayName: schema.profiles.displayName,
      ownerAvatarColor: schema.profiles.avatarColor,
    })
    .from(schema.collections)
    .innerJoin(
      schema.profiles,
      eq(schema.collections.userId, schema.profiles.id)
    )
    .leftJoin(
      schema.titles,
      eq(schema.collections.coverTitleId, schema.titles.id)
    )
    .where(whereClause)
    .orderBy(desc(schema.collections.createdAt));

  if (collectionsList.length === 0) {
    return [];
  }

  // Get item counts per collection
  const counts = await Promise.all(
    collectionsList.map(async (col) => {
      const res = await db
        .select({ count: count() })
        .from(schema.collectionItems)
        .where(eq(schema.collectionItems.collectionId, col.id));
      return { id: col.id, count: res[0]?.count || 0 };
    })
  );

  const countMap = new Map(counts.map((c) => [c.id, c.count]));

  return collectionsList.map((col) => ({
    id: col.id,
    userId: col.userId,
    name: col.name,
    description: col.description,
    isPublic: col.isPublic,
    coverTitleId: col.coverTitleId,
    coverTitleSlug: col.coverTitleSlug,
    itemCount: countMap.get(col.id) || 0,
    createdAt: col.createdAt,
    updatedAt: col.updatedAt,
    owner: {
      id: col.userId,
      username: col.ownerUsername,
      displayName: col.ownerDisplayName,
      avatarColor: col.ownerAvatarColor,
    },
  }));
}

/**
 * Get detailed collection with ordered items
 */
export async function getCollectionDetail(
  collectionId: string,
  viewerId?: string | null
): Promise<CollectionDetail | null> {
  const collectionRows = await db
    .select({
      id: schema.collections.id,
      userId: schema.collections.userId,
      name: schema.collections.name,
      description: schema.collections.description,
      isPublic: schema.collections.isPublic,
      coverTitleId: schema.collections.coverTitleId,
      coverTitleSlug: schema.titles.slug,
      commentCount: schema.collections.commentCount,
      commentsDisabled: schema.collections.commentsDisabled,
      commentsAdminLocked: schema.collections.commentsAdminLocked,
      createdAt: schema.collections.createdAt,
      updatedAt: schema.collections.updatedAt,
      ownerUsername: schema.profiles.username,
      ownerDisplayName: schema.profiles.displayName,
      ownerAvatarColor: schema.profiles.avatarColor,
    })
    .from(schema.collections)
    .innerJoin(
      schema.profiles,
      eq(schema.collections.userId, schema.profiles.id)
    )
    .leftJoin(
      schema.titles,
      eq(schema.collections.coverTitleId, schema.titles.id)
    )
    .where(eq(schema.collections.id, collectionId))
    .limit(1);

  const col = collectionRows[0];
  if (!col) return null;

  const isOwner = viewerId === col.userId;
  if (!col.isPublic && !isOwner) {
    return null;
  }

  // Fetch items ordered by position
  const itemsRows = await db
    .select({
      id: schema.collectionItems.id,
      titleId: schema.collectionItems.titleId,
      position: schema.collectionItems.position,
      addedAt: schema.collectionItems.addedAt,
      titleSlug: schema.titles.slug,
      titleName: schema.titles.title,
      titleType: schema.titles.type,
      titleYear: schema.titles.year,
      titleCoverUrl: schema.titles.coverSourceUrl,
    })
    .from(schema.collectionItems)
    .innerJoin(
      schema.titles,
      eq(schema.collectionItems.titleId, schema.titles.id)
    )
    .where(eq(schema.collectionItems.collectionId, collectionId))
    .orderBy(
      asc(schema.collectionItems.position),
      asc(schema.collectionItems.addedAt)
    );

  const items: CollectionItemDetail[] = itemsRows.map((item) => ({
    id: item.id,
    titleId: item.titleId,
    position: item.position,
    addedAt: item.addedAt,
    title: {
      id: item.titleId,
      slug: item.titleSlug,
      title: item.titleName,
      type: item.titleType as MediaType,
      year: item.titleYear,
      coverImageUrl: item.titleCoverUrl,
    },
  }));

  return {
    id: col.id,
    userId: col.userId,
    name: col.name,
    description: col.description,
    isPublic: col.isPublic,
    coverTitleId: col.coverTitleId,
    coverTitleSlug: col.coverTitleSlug,
    itemCount: items.length,
    commentCount: col.commentCount ?? 0,
    commentsDisabled: col.commentsDisabled ?? false,
    commentsAdminLocked: col.commentsAdminLocked ?? false,
    createdAt: col.createdAt,
    updatedAt: col.updatedAt,
    owner: {
      id: col.userId,
      username: col.ownerUsername,
      displayName: col.ownerDisplayName,
      avatarColor: col.ownerAvatarColor,
    },
    items,
  };
}

/**
 * Get user's collections with hasTitle boolean (for title dialog)
 */
export async function getUserCollectionsForTitle(
  userId: string,
  titleId: string
): Promise<
  Array<{
    id: string;
    name: string;
    isPublic: boolean;
    hasTitle: boolean;
    itemCount: number;
  }>
> {
  const userCollections = await db
    .select({
      id: schema.collections.id,
      name: schema.collections.name,
      isPublic: schema.collections.isPublic,
    })
    .from(schema.collections)
    .where(eq(schema.collections.userId, userId))
    .orderBy(desc(schema.collections.createdAt));

  if (userCollections.length === 0) {
    return [];
  }

  const results = await Promise.all(
    userCollections.map(async (col) => {
      const [itemExists, totalItems] = await Promise.all([
        db
          .select({ id: schema.collectionItems.id })
          .from(schema.collectionItems)
          .where(
            and(
              eq(schema.collectionItems.collectionId, col.id),
              eq(schema.collectionItems.titleId, titleId)
            )
          )
          .limit(1),
        db
          .select({ count: count() })
          .from(schema.collectionItems)
          .where(eq(schema.collectionItems.collectionId, col.id)),
      ]);

      return {
        id: col.id,
        name: col.name,
        isPublic: col.isPublic,
        hasTitle: itemExists.length > 0,
        itemCount: totalItems[0]?.count || 0,
      };
    })
  );

  return results;
}

export interface PublicFeaturedCollection {
  id: string;
  name: string;
  description: string | null;
  itemCount: number;
  updatedAt: Date;
  owner: {
    username: string;
    displayName: string | null;
    avatarColor: string;
  };
}

/**
 * Retrieve up to N public collections containing a given title, ordered by updatedAt desc
 */
export async function getPublicCollectionsFeaturingTitle(
  titleId: string,
  limit: number = 5
): Promise<PublicFeaturedCollection[]> {
  const rows = await db
    .select({
      id: schema.collections.id,
      name: schema.collections.name,
      description: schema.collections.description,
      updatedAt: schema.collections.updatedAt,
      ownerUsername: schema.profiles.username,
      ownerDisplayName: schema.profiles.displayName,
      ownerAvatarColor: schema.profiles.avatarColor,
    })
    .from(schema.collectionItems)
    .innerJoin(
      schema.collections,
      eq(schema.collectionItems.collectionId, schema.collections.id)
    )
    .innerJoin(
      schema.profiles,
      eq(schema.collections.userId, schema.profiles.id)
    )
    .where(
      and(
        eq(schema.collectionItems.titleId, titleId),
        eq(schema.collections.isPublic, true)
      )
    )
    .orderBy(desc(schema.collections.updatedAt))
    .limit(limit);

  if (rows.length === 0) {
    return [];
  }

  const results = await Promise.all(
    rows.map(async (r) => {
      const res = await db
        .select({ count: count() })
        .from(schema.collectionItems)
        .where(eq(schema.collectionItems.collectionId, r.id));

      return {
        id: r.id,
        name: r.name,
        description: r.description,
        itemCount: res[0]?.count || 0,
        updatedAt: r.updatedAt,
        owner: {
          username: r.ownerUsername,
          displayName: r.ownerDisplayName,
          avatarColor: r.ownerAvatarColor,
        },
      };
    })
  );

  return results;
}
