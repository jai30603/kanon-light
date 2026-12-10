import { displayTitleSql } from "@/features/catalog/display-title";
import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, asc, count, sql, inArray } from "drizzle-orm";
import { MediaType } from "@/lib/types";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getAppSetting } from "@/features/admin/settings-query";
import { buildCollectionVisibilityCondition } from "./visibility";
import {
  decodeDirectoryCursor,
  encodeDirectoryCursor,
  escapeLikePattern,
  type DirectorySort,
} from "./rules";

export type { DirectorySort };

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
  directoryUnlisted?: boolean;
  adminHiddenFromDirectory?: boolean;
  featuredAt?: Date | null;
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
  viewerHasLiked?: boolean;
  likeCount?: number;
}

/**
 * Get all public collections (or all collections if viewer is owner) for a user
 */
export async function getUserCollections(
  userId: string,
  viewerId?: string | null,
  options: { viewerIsAdmin?: boolean } = {}
): Promise<CollectionSummary[]> {
  const showDevUnpublished = isDevUnpublishedMode();
  const publishCheckSql = showDevUnpublished
    ? sql`true`
    : eq(schema.titles.isPublishable, true);

  const visibilityCondition = buildCollectionVisibilityCondition({
    viewerId,
    viewerIsAdmin: options.viewerIsAdmin,
  });

  const whereClause = and(
    eq(schema.collections.userId, userId),
    visibilityCondition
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
      and(
        eq(schema.collections.coverTitleId, schema.titles.id),
        publishCheckSql
      )
    )
    .where(whereClause)
    .orderBy(desc(schema.collections.createdAt));

  if (collectionsList.length === 0) {
    return [];
  }

  // Get item counts per collection respecting rights-gating
  const counts = await Promise.all(
    collectionsList.map(async (col) => {
      const res = await db
        .select({ count: count() })
        .from(schema.collectionItems)
        .innerJoin(
          schema.titles,
          eq(schema.collectionItems.titleId, schema.titles.id)
        )
        .where(
          and(eq(schema.collectionItems.collectionId, col.id), publishCheckSql)
        );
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
    coverTitleId: col.coverTitleSlug ? col.coverTitleId : null,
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
  viewerId?: string | null,
  options: { viewerIsAdmin?: boolean } = {}
): Promise<CollectionDetail | null> {
  const showDevUnpublished = isDevUnpublishedMode();
  const publishCheckSql = showDevUnpublished
    ? sql`true`
    : eq(schema.titles.isPublishable, true);

  const visibilityCondition = buildCollectionVisibilityCondition({
    viewerId,
    viewerIsAdmin: options.viewerIsAdmin,
  });

  const collectionRows = await db
    .select({
      id: schema.collections.id,
      userId: schema.collections.userId,
      name: schema.collections.name,
      description: schema.collections.description,
      isPublic: schema.collections.isPublic,
      coverTitleId: schema.collections.coverTitleId,
      coverTitleSlug: schema.titles.slug,
      likeCount: schema.collections.likeCount,
      commentCount: schema.collections.commentCount,
      commentsDisabled: schema.collections.commentsDisabled,
      commentsAdminLocked: schema.collections.commentsAdminLocked,
      directoryUnlisted: schema.collections.directoryUnlisted,
      adminHiddenFromDirectory: schema.collections.adminHiddenFromDirectory,
      featuredAt: schema.collections.featuredAt,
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
      and(
        eq(schema.collections.coverTitleId, schema.titles.id),
        publishCheckSql
      )
    )
    .where(and(eq(schema.collections.id, collectionId), visibilityCondition))
    .limit(1);

  const col = collectionRows[0];
  if (!col) return null;

  const isOwner = viewerId === col.userId;
  if (!col.isPublic && !isOwner && !options.viewerIsAdmin) {
    return null;
  }

  // Fetch items ordered by position, respecting rights-gating rules
  const itemsRows = await db
    .select({
      id: schema.collectionItems.id,
      titleId: schema.collectionItems.titleId,
      position: schema.collectionItems.position,
      addedAt: schema.collectionItems.addedAt,
      titleSlug: schema.titles.slug,
      titleName: displayTitleSql(),
      titleType: schema.titles.type,
      titleYear: schema.titles.year,
      titleCoverUrl: schema.titles.coverSourceUrl,
    })
    .from(schema.collectionItems)
    .innerJoin(
      schema.titles,
      eq(schema.collectionItems.titleId, schema.titles.id)
    )
    .where(
      and(
        eq(schema.collectionItems.collectionId, collectionId),
        publishCheckSql
      )
    )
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

  let viewerHasLiked = false;
  if (viewerId) {
    const [likeRow] = await db
      .select({ id: schema.collectionLikes.id })
      .from(schema.collectionLikes)
      .where(
        and(
          eq(schema.collectionLikes.collectionId, collectionId),
          eq(schema.collectionLikes.userId, viewerId)
        )
      )
      .limit(1);
    viewerHasLiked = Boolean(likeRow);
  }

  return {
    id: col.id,
    userId: col.userId,
    name: col.name,
    description: col.description,
    isPublic: col.isPublic,
    coverTitleId: col.coverTitleId,
    coverTitleSlug: col.coverTitleSlug,
    itemCount: items.length,
    likeCount: col.likeCount ?? 0,
    viewerHasLiked,
    commentCount: col.commentCount ?? 0,
    commentsDisabled: col.commentsDisabled ?? false,
    commentsAdminLocked: col.commentsAdminLocked ?? false,
    directoryUnlisted: col.directoryUnlisted ?? false,
    adminHiddenFromDirectory: col.adminHiddenFromDirectory ?? false,
    featuredAt: col.featuredAt ?? null,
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
  limit: number = 5,
  options: { viewerId?: string | null; viewerIsAdmin?: boolean } = {}
): Promise<PublicFeaturedCollection[]> {
  const showDevUnpublished = isDevUnpublishedMode();
  const publishCheckSql = showDevUnpublished
    ? sql`true`
    : eq(schema.titles.isPublishable, true);

  const visibilityCondition = buildCollectionVisibilityCondition({
    viewerId: options.viewerId,
    viewerIsAdmin: options.viewerIsAdmin,
    requireDirectoryPublic: true,
  });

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
      and(eq(schema.collectionItems.titleId, titleId), visibilityCondition)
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
        .innerJoin(
          schema.titles,
          eq(schema.collectionItems.titleId, schema.titles.id)
        )
        .where(
          and(eq(schema.collectionItems.collectionId, r.id), publishCheckSql)
        );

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

export interface DirectoryCollectionItemPreview {
  titleId: string;
  slug: string;
  title: string;
  type: MediaType;
  year: number | null;
  coverUrl: string | null;
}

export interface DirectoryCollectionCard {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  itemCount: number;
  likeCount: number;
  commentCount: number;
  viewerHasLiked?: boolean;
  featuredAt: Date | null;
  createdAt: Date;
  owner: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
  };
  viewerFollowStatus?: "following" | "requested" | "follow" | "self";
  previewItems: DirectoryCollectionItemPreview[];
}

export interface GetCollectionsDirectoryInput {
  q?: string;
  mediaType?: MediaType;
  sort?: DirectorySort;
  cursor?: string;
  limit?: number;
  viewerId?: string | null;
}

export interface GetCollectionsDirectoryResult {
  collections: DirectoryCollectionCard[];
  featuredCollections: DirectoryCollectionCard[];
  nextCursor: string | null;
  hasMore: boolean;
  isGlobalEnabled: boolean;
  unavailableError?: boolean;
}

/**
 * Keyset-paginated directory listing for public collections.
 * Only returns collections that are:
 * - Public
 * - Creator profile is public & not suspended
 * - Not admin-hidden from directory
 * - Not unlisted by owner
 * - Not blocked by/from the viewer
 * - Contain at least one visible rights-gated title
 */
export async function getCollectionsDirectory(
  input: GetCollectionsDirectoryInput = {}
): Promise<GetCollectionsDirectoryResult> {
  const {
    q,
    mediaType,
    sort = "newest",
    cursor,
    limit = 24,
    viewerId = null,
  } = input;

  // 1. Global kill switch check
  const settingRes = await getAppSetting<{ enabled: boolean }>(
    "collections_directory_enabled",
    { enabled: true }
  );

  if (!settingRes.success) {
    return {
      collections: [],
      featuredCollections: [],
      nextCursor: null,
      hasMore: false,
      isGlobalEnabled: false,
      unavailableError: true,
    };
  }

  if (!settingRes.value.enabled) {
    return {
      collections: [],
      featuredCollections: [],
      nextCursor: null,
      hasMore: false,
      isGlobalEnabled: false,
    };
  }

  const showDevUnpublished = isDevUnpublishedMode();
  const publishCheckSql = showDevUnpublished
    ? sql`true`
    : sql`t.is_publishable = true`;

  // Base visibility conditions for any public directory collection
  const baseConditions = [
    buildCollectionVisibilityCondition({
      viewerId,
      requireDirectoryPublic: true,
    }),
  ];

  // Media type filter
  if (mediaType) {
    baseConditions.push(
      sql`EXISTS (
        SELECT 1 FROM ${schema.collectionItems} ci
        INNER JOIN ${schema.titles} t ON ci.title_id = t.id
        WHERE ci.collection_id = ${schema.collections.id}
          AND t.type = ${mediaType}
          AND (${publishCheckSql})
      )`
    );
  }

  // Search filter (name, description, or creator username)
  if (q && q.trim()) {
    const escaped = escapeLikePattern(q.trim());
    const searchPattern = `%${escaped}%`;
    baseConditions.push(
      sql`(${schema.collections.name} ILIKE ${searchPattern} ESCAPE '\\' OR ${schema.collections.description} ILIKE ${searchPattern} ESCAPE '\\' OR ${schema.profiles.username} ILIKE ${searchPattern} ESCAPE '\\')`
    );
  }

  const visibleCountSql = sql<number>`(
    SELECT count(*)::int
    FROM ${schema.collectionItems} ci
    INNER JOIN ${schema.titles} t ON ci.title_id = t.id
    WHERE ci.collection_id = ${schema.collections.id}
      AND (${publishCheckSql})
  )`;

  // Keyset cursor pagination condition
  const decodedCursor = cursor ? decodeDirectoryCursor(cursor) : null;
  const cursorConditions = [...baseConditions];

  if (decodedCursor) {
    if (sort === "titles" && typeof decodedCursor.titleCount === "number") {
      cursorConditions.push(
        sql`(${visibleCountSql} < ${decodedCursor.titleCount} OR (${visibleCountSql} = ${decodedCursor.titleCount} AND (${schema.collections.createdAt} < ${decodedCursor.createdAt}::timestamptz OR (${schema.collections.createdAt} = ${decodedCursor.createdAt}::timestamptz AND ${schema.collections.id} < ${decodedCursor.id}::uuid))))`
      );
    } else if (
      sort === "discussed" &&
      typeof decodedCursor.commentCount === "number"
    ) {
      cursorConditions.push(
        sql`(${schema.collections.commentCount} < ${decodedCursor.commentCount} OR (${schema.collections.commentCount} = ${decodedCursor.commentCount} AND (${schema.collections.createdAt} < ${decodedCursor.createdAt}::timestamptz OR (${schema.collections.createdAt} = ${decodedCursor.createdAt}::timestamptz AND ${schema.collections.id} < ${decodedCursor.id}::uuid))))`
      );
    } else {
      cursorConditions.push(
        sql`(${schema.collections.createdAt} < ${decodedCursor.createdAt}::timestamptz OR (${schema.collections.createdAt} = ${decodedCursor.createdAt}::timestamptz AND ${schema.collections.id} < ${decodedCursor.id}::uuid))`
      );
    }
  }

  // Order by clause
  let orderByClause = [
    desc(schema.collections.createdAt),
    desc(schema.collections.id),
  ];
  if (sort === "titles") {
    orderByClause = [
      desc(visibleCountSql),
      desc(schema.collections.createdAt),
      desc(schema.collections.id),
    ];
  } else if (sort === "discussed") {
    orderByClause = [
      desc(schema.collections.commentCount),
      desc(schema.collections.createdAt),
      desc(schema.collections.id),
    ];
  }

  // Fetch limit + 1
  const fetchLimit = limit + 1;
  const rows = await db
    .select({
      id: schema.collections.id,
      userId: schema.collections.userId,
      name: schema.collections.name,
      description: schema.collections.description,
      likeCount: schema.collections.likeCount,
      commentCount: schema.collections.commentCount,
      featuredAt: schema.collections.featuredAt,
      createdAt: schema.collections.createdAt,
      itemCount: visibleCountSql,
      ownerUsername: schema.profiles.username,
      ownerDisplayName: schema.profiles.displayName,
      ownerAvatarColor: schema.profiles.avatarColor,
    })
    .from(schema.collections)
    .innerJoin(
      schema.profiles,
      eq(schema.collections.userId, schema.profiles.id)
    )
    .where(and(...cursorConditions))
    .orderBy(...orderByClause)
    .limit(fetchLimit);

  const hasMore = rows.length > limit;
  const listRows = hasMore ? rows.slice(0, limit) : rows;

  // Determine if featured strip should be fetched (only on initial default view)
  const isDefaultView =
    !q && !mediaType && (!sort || sort === "newest") && !cursor;

  let featuredRows: typeof listRows = [];
  if (isDefaultView) {
    const featuredConditions = [
      ...baseConditions,
      sql`${schema.collections.featuredAt} IS NOT NULL`,
    ];
    featuredRows = await db
      .select({
        id: schema.collections.id,
        userId: schema.collections.userId,
        name: schema.collections.name,
        description: schema.collections.description,
        likeCount: schema.collections.likeCount,
        commentCount: schema.collections.commentCount,
        featuredAt: schema.collections.featuredAt,
        createdAt: schema.collections.createdAt,
        itemCount: visibleCountSql,
        ownerUsername: schema.profiles.username,
        ownerDisplayName: schema.profiles.displayName,
        ownerAvatarColor: schema.profiles.avatarColor,
      })
      .from(schema.collections)
      .innerJoin(
        schema.profiles,
        eq(schema.collections.userId, schema.profiles.id)
      )
      .where(and(...featuredConditions))
      .orderBy(desc(schema.collections.featuredAt))
      .limit(6);
  }

  // Collect all unique collection IDs from main list and featured list
  const allColIds = Array.from(
    new Set([...listRows.map((r) => r.id), ...featuredRows.map((r) => r.id)])
  );

  // Batch fetch previews (up to 4 per collection)
  const previewMap = new Map<string, DirectoryCollectionItemPreview[]>();
  if (allColIds.length > 0) {
    const previewRows = await db
      .select({
        collectionId: schema.collectionItems.collectionId,
        titleId: schema.collectionItems.titleId,
        slug: schema.titles.slug,
        title: displayTitleSql(),
        type: schema.titles.type,
        year: schema.titles.year,
        coverUrl: schema.titles.coverSourceUrl,
      })
      .from(schema.collectionItems)
      .innerJoin(
        schema.titles,
        eq(schema.collectionItems.titleId, schema.titles.id)
      )
      .where(
        and(
          inArray(schema.collectionItems.collectionId, allColIds),
          // This query joins titles without the "t" alias publishCheckSql uses.
          showDevUnpublished ? sql`true` : eq(schema.titles.isPublishable, true)
        )
      )
      .orderBy(
        asc(schema.collectionItems.position),
        asc(schema.collectionItems.addedAt)
      );

    for (const p of previewRows) {
      const items = previewMap.get(p.collectionId) ?? [];
      if (items.length < 4) {
        items.push({
          titleId: p.titleId,
          slug: p.slug,
          title: p.title,
          type: p.type as MediaType,
          year: p.year,
          coverUrl: p.coverUrl,
        });
        previewMap.set(p.collectionId, items);
      }
    }
  }

  // Batch fetch follow states if viewer is logged in
  const allUserIds = Array.from(
    new Set([
      ...listRows.map((r) => r.userId),
      ...featuredRows.map((r) => r.userId),
    ])
  );

  const followStatusMap = new Map<
    string,
    "following" | "requested" | "follow" | "self"
  >();

  if (viewerId && allUserIds.length > 0) {
    const followRows = await db
      .select({
        followingId: schema.follows.followingId,
        status: schema.follows.status,
      })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, viewerId),
          inArray(schema.follows.followingId, allUserIds)
        )
      );

    const dbFollowMap = new Map<string, string>();
    for (const f of followRows) {
      dbFollowMap.set(f.followingId, f.status);
    }

    for (const uId of allUserIds) {
      if (uId === viewerId) {
        followStatusMap.set(uId, "self");
      } else {
        const st = dbFollowMap.get(uId);
        if (st === "accepted") {
          followStatusMap.set(uId, "following");
        } else if (st === "pending") {
          followStatusMap.set(uId, "requested");
        } else {
          followStatusMap.set(uId, "follow");
        }
      }
    }
  }

  // Batch fetch liked status if viewer is logged in
  const viewerLikedSet = new Set<string>();
  if (viewerId && allColIds.length > 0) {
    const likedRows = await db
      .select({ collectionId: schema.collectionLikes.collectionId })
      .from(schema.collectionLikes)
      .where(
        and(
          eq(schema.collectionLikes.userId, viewerId),
          inArray(schema.collectionLikes.collectionId, allColIds)
        )
      );
    for (const l of likedRows) {
      viewerLikedSet.add(l.collectionId);
    }
  }

  const mapToCard = (
    r: (typeof listRows)[number]
  ): DirectoryCollectionCard => ({
    id: r.id,
    userId: r.userId,
    name: r.name,
    description: r.description,
    itemCount: Number(r.itemCount || 0),
    likeCount: r.likeCount || 0,
    commentCount: r.commentCount || 0,
    viewerHasLiked: viewerLikedSet.has(r.id),
    featuredAt: r.featuredAt,
    createdAt: r.createdAt,
    owner: {
      id: r.userId,
      username: r.ownerUsername,
      displayName: r.ownerDisplayName,
      avatarColor: r.ownerAvatarColor,
    },
    viewerFollowStatus: viewerId
      ? followStatusMap.get(r.userId) || "follow"
      : "follow",
    previewItems: previewMap.get(r.id) || [],
  });

  const collections = listRows.map(mapToCard);
  const featuredCollections = featuredRows.map(mapToCard);

  // Compute next cursor
  let nextCursor: string | null = null;
  if (hasMore && listRows.length > 0) {
    const lastItem = listRows[listRows.length - 1];
    nextCursor = encodeDirectoryCursor({
      id: lastItem.id,
      createdAt: lastItem.createdAt.toISOString(),
      titleCount:
        sort === "titles" ? Number(lastItem.itemCount || 0) : undefined,
      commentCount:
        sort === "discussed" ? lastItem.commentCount || 0 : undefined,
    });
  }

  return {
    collections,
    featuredCollections,
    nextCursor,
    hasMore,
    isGlobalEnabled: true,
  };
}

/**
 * Title ids from `titleIds` that the viewer marked completed. One indexed
 * query; empty on error so the page still renders.
 */
export async function getViewerCompletedTitleIds(
  viewerId: string,
  titleIds: string[]
): Promise<string[]> {
  if (titleIds.length === 0) return [];
  try {
    const rows = await db
      .select({ titleId: schema.libraryEntries.titleId })
      .from(schema.libraryEntries)
      .where(
        and(
          eq(schema.libraryEntries.userId, viewerId),
          eq(schema.libraryEntries.status, "completed"),
          inArray(schema.libraryEntries.titleId, titleIds)
        )
      );
    return rows.map((r) => r.titleId);
  } catch {
    return [];
  }
}
