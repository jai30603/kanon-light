import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, inArray, sql, notExists, or } from "drizzle-orm";
import { getAppSetting } from "@/features/admin/settings-query";
import { logger } from "@/lib/logger";
import {
  filterAndRankSocialProofLikers,
  type RawSocialProofCandidate,
  type SocialProofDisplay,
} from "./rules";

export type SocialProofSurface =
  "title_favorites" | "collection_likes" | "review_likes" | "post_likes";

/**
 * Batched server query to resolve social proof ("Liked by @a, @b and N others you follow")
 * for a list of target IDs on a given surface.
 *
 * Guarantees:
 * - 0 queries if viewer is logged out or targetIds is empty
 * - 0 queries / graceful empty fallback if social_proof_enabled is false or DB errors
 * - Single batched query per surface per page (never per card)
 * - Invariants enforced: accepted follows only, non-suspended, share_likes_with_followers=true,
 *   bidirectional block excluded, self excluded.
 */
export async function getBatchSocialProof(params: {
  surface: SocialProofSurface;
  targetIds: string[];
  viewerId?: string | null;
  verb?: "Liked" | "Favorited";
}): Promise<Record<string, SocialProofDisplay>> {
  const { surface, targetIds, viewerId, verb = "Liked" } = params;

  if (!viewerId || !targetIds || targetIds.length === 0) {
    return {};
  }

  const uniqueIds = Array.from(new Set(targetIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return {};
  }

  // 1. Check global admin setting (missing row = enabled; DB error = hide silently)
  try {
    const settingRes = await getAppSetting<{ enabled: boolean }>(
      "social_proof_enabled",
      { enabled: true }
    );
    if (!settingRes.success || settingRes.value.enabled === false) {
      return {};
    }
  } catch (err) {
    logger.error("getBatchSocialProof admin switch lookup failed", err);
    return {};
  }

  try {
    // 2. Select appropriate table mapping
    let rows: Array<{
      targetId: string;
      userId: string;
      username: string;
      displayName: string | null;
      avatarColor: string | null;
      isPrivate: boolean;
      isSuspended: boolean;
      shareLikesWithFollowers: boolean;
      likedAt: Date;
    }> = [];

    // Block exclusion condition: NOT EXISTS block in either direction
    const notBlockedSql = notExists(
      db
        .select({ id: schema.blocks.id })
        .from(schema.blocks)
        .where(
          or(
            and(
              eq(schema.blocks.blockerId, viewerId),
              eq(schema.blocks.blockedId, schema.profiles.id)
            ),
            and(
              eq(schema.blocks.blockerId, schema.profiles.id),
              eq(schema.blocks.blockedId, viewerId)
            )
          )
        )
    );

    if (surface === "title_favorites") {
      rows = await db
        .select({
          targetId: schema.titleFavorites.titleId,
          userId: schema.profiles.id,
          username: schema.profiles.username,
          displayName: schema.profiles.displayName,
          avatarColor: schema.profiles.avatarColor,
          isPrivate: schema.profiles.isPrivate,
          isSuspended: schema.profiles.isSuspended,
          shareLikesWithFollowers: schema.profiles.shareLikesWithFollowers,
          likedAt: schema.titleFavorites.createdAt,
        })
        .from(schema.titleFavorites)
        .innerJoin(
          schema.follows,
          and(
            eq(schema.follows.followingId, schema.titleFavorites.userId),
            eq(schema.follows.followerId, viewerId),
            eq(schema.follows.status, "accepted")
          )
        )
        .innerJoin(
          schema.profiles,
          eq(schema.profiles.id, schema.titleFavorites.userId)
        )
        .where(
          and(
            inArray(schema.titleFavorites.titleId, uniqueIds),
            sql`${schema.titleFavorites.userId} != ${viewerId}::uuid`,
            eq(schema.profiles.isSuspended, false),
            eq(schema.profiles.shareLikesWithFollowers, true),
            notBlockedSql
          )
        )
        .orderBy(schema.titleFavorites.createdAt);
    } else if (surface === "collection_likes") {
      rows = await db
        .select({
          targetId: schema.collectionLikes.collectionId,
          userId: schema.profiles.id,
          username: schema.profiles.username,
          displayName: schema.profiles.displayName,
          avatarColor: schema.profiles.avatarColor,
          isPrivate: schema.profiles.isPrivate,
          isSuspended: schema.profiles.isSuspended,
          shareLikesWithFollowers: schema.profiles.shareLikesWithFollowers,
          likedAt: schema.collectionLikes.createdAt,
        })
        .from(schema.collectionLikes)
        .innerJoin(
          schema.follows,
          and(
            eq(schema.follows.followingId, schema.collectionLikes.userId),
            eq(schema.follows.followerId, viewerId),
            eq(schema.follows.status, "accepted")
          )
        )
        .innerJoin(
          schema.profiles,
          eq(schema.profiles.id, schema.collectionLikes.userId)
        )
        .where(
          and(
            inArray(schema.collectionLikes.collectionId, uniqueIds),
            sql`${schema.collectionLikes.userId} != ${viewerId}::uuid`,
            eq(schema.profiles.isSuspended, false),
            eq(schema.profiles.shareLikesWithFollowers, true),
            notBlockedSql
          )
        )
        .orderBy(schema.collectionLikes.createdAt);
    } else if (surface === "review_likes") {
      rows = await db
        .select({
          targetId: schema.reviewLikes.reviewId,
          userId: schema.profiles.id,
          username: schema.profiles.username,
          displayName: schema.profiles.displayName,
          avatarColor: schema.profiles.avatarColor,
          isPrivate: schema.profiles.isPrivate,
          isSuspended: schema.profiles.isSuspended,
          shareLikesWithFollowers: schema.profiles.shareLikesWithFollowers,
          likedAt: schema.reviewLikes.createdAt,
        })
        .from(schema.reviewLikes)
        .innerJoin(
          schema.follows,
          and(
            eq(schema.follows.followingId, schema.reviewLikes.userId),
            eq(schema.follows.followerId, viewerId),
            eq(schema.follows.status, "accepted")
          )
        )
        .innerJoin(
          schema.profiles,
          eq(schema.profiles.id, schema.reviewLikes.userId)
        )
        .where(
          and(
            inArray(schema.reviewLikes.reviewId, uniqueIds),
            sql`${schema.reviewLikes.userId} != ${viewerId}::uuid`,
            eq(schema.profiles.isSuspended, false),
            eq(schema.profiles.shareLikesWithFollowers, true),
            notBlockedSql
          )
        )
        .orderBy(schema.reviewLikes.createdAt);
    } else if (surface === "post_likes") {
      rows = await db
        .select({
          targetId: schema.postLikes.postId,
          userId: schema.profiles.id,
          username: schema.profiles.username,
          displayName: schema.profiles.displayName,
          avatarColor: schema.profiles.avatarColor,
          isPrivate: schema.profiles.isPrivate,
          isSuspended: schema.profiles.isSuspended,
          shareLikesWithFollowers: schema.profiles.shareLikesWithFollowers,
          likedAt: schema.postLikes.createdAt,
        })
        .from(schema.postLikes)
        .innerJoin(
          schema.follows,
          and(
            eq(schema.follows.followingId, schema.postLikes.userId),
            eq(schema.follows.followerId, viewerId),
            eq(schema.follows.status, "accepted")
          )
        )
        .innerJoin(
          schema.profiles,
          eq(schema.profiles.id, schema.postLikes.userId)
        )
        .where(
          and(
            inArray(schema.postLikes.postId, uniqueIds),
            sql`${schema.postLikes.userId} != ${viewerId}::uuid`,
            eq(schema.profiles.isSuspended, false),
            eq(schema.profiles.shareLikesWithFollowers, true),
            notBlockedSql
          )
        )
        .orderBy(schema.postLikes.createdAt);
    }

    // 3. Group candidates by targetId
    const candidatesByTarget: Record<string, RawSocialProofCandidate[]> = {};
    for (const id of uniqueIds) {
      candidatesByTarget[id] = [];
    }

    for (const row of rows) {
      if (!candidatesByTarget[row.targetId]) {
        candidatesByTarget[row.targetId] = [];
      }
      candidatesByTarget[row.targetId].push({
        userId: row.userId,
        username: row.username,
        displayName: row.displayName,
        avatarColor: row.avatarColor,
        isPrivate: row.isPrivate,
        isSuspended: row.isSuspended,
        shareLikesWithFollowers: row.shareLikesWithFollowers,
        likedAt: row.likedAt,
        isFollowedByViewer: true,
        isBlockedByViewer: false,
        isViewerBlockedByLiker: false,
      });
    }

    // 4. Transform each target's candidates through pure ranking/formatting
    const result: Record<string, SocialProofDisplay> = {};
    for (const [id, candidates] of Object.entries(candidatesByTarget)) {
      const display = filterAndRankSocialProofLikers({
        candidates,
        viewerId,
        verb,
      });
      if (display.totalCount > 0) {
        result[id] = display;
      }
    }

    return result;
  } catch (err) {
    logger.error("getBatchSocialProof error for surface ${surface}", err);
    return {};
  }
}
