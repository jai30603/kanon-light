import "server-only";

import * as schema from "@/db/schema";
import { eq, and, or, sql, type SQL } from "drizzle-orm";
import { isDevUnpublishedMode } from "@/features/catalog/queries";

export interface BuildCollectionVisibilityOptions {
  viewerId?: string | null;
  viewerIsAdmin?: boolean;
  requireDirectoryPublic?: boolean;
}

/**
 * Returns SQL fragment to verify a title is publishable (or dev unpublished mode is active).
 */
export function buildTitlePublishableCheck(titleTableAlias?: string): SQL {
  const showDevUnpublished = isDevUnpublishedMode();
  if (showDevUnpublished) {
    return sql`true`;
  }
  if (titleTableAlias) {
    return sql`${sql.raw(titleTableAlias)}.is_publishable = true`;
  }
  return eq(schema.titles.isPublishable, true);
}

/**
 * Single canonical collection visibility condition.
 *
 * Invariants enforced:
 * 1. Admin exemption: viewerIsAdmin sees all collections.
 * 2. Suspension filter: collection owner must not be suspended (unless viewer is owner).
 * 3. Two-way block check: neither viewer blocks owner, nor owner blocks viewer (schema.blocks).
 * 4. Privacy & Public state:
 *    - If directory public: collection must be public, not unlisted, not admin-hidden, and owner profile public.
 *    - If direct detail/list: owner can view; otherwise collection must be public AND (owner public OR viewer is accepted follower).
 * 5. Rights-gating: in public listings, collection must contain at least one publishable title.
 */
export function buildCollectionVisibilityCondition(
  options: BuildCollectionVisibilityOptions
): SQL {
  const {
    viewerId,
    viewerIsAdmin = false,
    requireDirectoryPublic = false,
  } = options;

  if (viewerIsAdmin) {
    return sql`true`;
  }

  const publishCheck = buildTitlePublishableCheck("t");

  // Directory listing (strict public directory rules)
  if (requireDirectoryPublic) {
    const baseConditions: SQL[] = [
      eq(schema.collections.isPublic, true),
      eq(schema.collections.directoryUnlisted, false),
      eq(schema.collections.adminHiddenFromDirectory, false),
      eq(schema.profiles.isPrivate, false),
      eq(schema.profiles.isSuspended, false),
      sql`EXISTS (
        SELECT 1 FROM ${schema.collectionItems} ci
        INNER JOIN ${schema.titles} t ON ci.title_id = t.id
        WHERE ci.collection_id = ${schema.collections.id}
          AND (${publishCheck})
      )`,
    ];

    if (viewerId) {
      baseConditions.push(
        sql`NOT EXISTS (
          SELECT 1 FROM ${schema.blocks}
          WHERE (${schema.blocks.blockerId} = ${viewerId} AND ${schema.blocks.blockedId} = ${schema.collections.userId})
             OR (${schema.blocks.blockerId} = ${schema.collections.userId} AND ${schema.blocks.blockedId} = ${viewerId})
        )`
      );
    }

    return and(...baseConditions)!;
  }

  // Direct access / user collection list
  if (!viewerId) {
    return and(
      eq(schema.collections.isPublic, true),
      eq(schema.profiles.isSuspended, false),
      eq(schema.profiles.isPrivate, false)
    )!;
  }

  const isOwnerCondition = eq(schema.collections.userId, viewerId);

  const nonOwnerAccessible = and(
    eq(schema.collections.isPublic, true),
    eq(schema.profiles.isSuspended, false),
    or(
      eq(schema.profiles.isPrivate, false),
      sql`EXISTS (
        SELECT 1 FROM ${schema.follows}
        WHERE ${schema.follows.followingId} = ${schema.profiles.id}
          AND ${schema.follows.followerId} = ${viewerId}
          AND ${schema.follows.status} = 'accepted'
      )`
    ),
    sql`NOT EXISTS (
      SELECT 1 FROM ${schema.blocks}
      WHERE (${schema.blocks.blockerId} = ${viewerId} AND ${schema.blocks.blockedId} = ${schema.collections.userId})
         OR (${schema.blocks.blockerId} = ${schema.collections.userId} AND ${schema.blocks.blockedId} = ${viewerId})
    )`
  );

  return or(isOwnerCondition, nonOwnerAccessible)!;
}
