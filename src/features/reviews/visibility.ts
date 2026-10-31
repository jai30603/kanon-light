import "server-only";

import * as schema from "@/db/schema";
import { eq, and, or, sql, type SQL } from "drizzle-orm";

export interface BuildReviewVisibilityOptions {
  viewerId?: string | null;
  viewerIsAdmin?: boolean;
}

/**
 * Single canonical review visibility condition for title reviews and user reviews.
 *
 * Invariants enforced:
 * 1. Admin exemption: viewerIsAdmin sees all reviews.
 * 2. Suspension filter: author must not be suspended (unless viewer is author).
 * 3. Privacy filter: author must not be private (unless viewer is author or accepted follower).
 * 4. Two-way block check: neither viewer blocks author, nor author blocks viewer (schema.blocks).
 */
export function buildReviewVisibilityCondition(
  options: BuildReviewVisibilityOptions
): SQL {
  const { viewerId, viewerIsAdmin = false } = options;

  if (viewerIsAdmin) {
    return sql`true`;
  }

  if (!viewerId) {
    return and(
      eq(schema.profiles.isSuspended, false),
      eq(schema.profiles.isPrivate, false)
    )!;
  }

  const suspensionCheck = or(
    eq(schema.reviews.userId, viewerId),
    eq(schema.profiles.isSuspended, false)
  );

  const privacyCheck = or(
    eq(schema.profiles.isPrivate, false),
    eq(schema.reviews.userId, viewerId),
    sql`EXISTS (
      SELECT 1 FROM ${schema.follows}
      WHERE ${schema.follows.followingId} = ${schema.profiles.id}
        AND ${schema.follows.followerId} = ${viewerId}
        AND ${schema.follows.status} = 'accepted'
    )`
  );

  const blockCheck = sql`NOT EXISTS (
    SELECT 1 FROM ${schema.blocks}
    WHERE (${schema.blocks.blockerId} = ${viewerId} AND ${schema.blocks.blockedId} = ${schema.profiles.id})
       OR (${schema.blocks.blockerId} = ${schema.profiles.id} AND ${schema.blocks.blockedId} = ${viewerId})
  )`;

  return and(suspensionCheck, privacyCheck, blockCheck)!;
}
