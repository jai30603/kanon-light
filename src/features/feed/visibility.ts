import "server-only";

import * as schema from "@/db/schema";
import { eq, and, or, sql, type SQL } from "drizzle-orm";

export interface BuildPostVisibilityOptions {
  viewerId?: string | null;
  excludeSelf?: boolean;
}

/**
 * Single canonical post visibility condition for all feed, post-counting, and shared-post queries.
 *
 * Invariants enforced:
 * 1. Author must NOT be suspended (profiles.is_suspended = false).
 * 2. If guest: author must NOT be private (profiles.is_private = false).
 * 3. If logged-in viewer:
 *    - Author is public, OR post is viewer's own (unless excludeSelf), OR viewer has accepted follow.
 *    - Two-way block check: neither viewer blocks author, nor author blocks viewer (schema.blocks).
 * 4. If excludeSelf: author must NOT be the viewer.
 */
export function buildPostVisibilityCondition(
  options: BuildPostVisibilityOptions
): SQL {
  const { viewerId, excludeSelf = false } = options;

  if (!viewerId) {
    return and(
      eq(schema.profiles.isSuspended, false),
      eq(schema.profiles.isPrivate, false)
    )!;
  }

  const basePrivateOrFollowOrSelf = or(
    eq(schema.profiles.isPrivate, false),
    ...(excludeSelf ? [] : [eq(schema.posts.userId, viewerId)]),
    sql`EXISTS (
      SELECT 1 FROM ${schema.follows}
      WHERE ${schema.follows.followingId} = ${schema.posts.userId}
        AND ${schema.follows.followerId} = ${viewerId}
        AND ${schema.follows.status} = 'accepted'
    )`
  );

  const blockCheck = sql`NOT EXISTS (
    SELECT 1 FROM ${schema.blocks}
    WHERE (${schema.blocks.blockerId} = ${viewerId} AND ${schema.blocks.blockedId} = ${schema.posts.userId})
       OR (${schema.blocks.blockerId} = ${schema.posts.userId} AND ${schema.blocks.blockedId} = ${viewerId})
  )`;

  return and(
    eq(schema.profiles.isSuspended, false),
    ...(excludeSelf ? [sql`${schema.posts.userId} != ${viewerId}::uuid`] : []),
    basePrivateOrFollowOrSelf,
    blockCheck
  )!;
}
