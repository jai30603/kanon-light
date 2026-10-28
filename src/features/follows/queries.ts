import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, or, count, desc } from "drizzle-orm";
import { logger } from "@/lib/logger";

export interface FollowRelationship {
  isFollowing: boolean;
  isPending: boolean;
  isFollowedBy: boolean;
}

export interface FollowUserItem {
  id: string; // follow id
  userId: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  isPrivate: boolean;
  createdAt: Date;
}

export interface PendingFollowRequest {
  id: string; // follow request id
  followerId: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  createdAt: Date;
}

/**
 * Get follow relationship between a viewer and a target user
 */
export async function getFollowRelationship(
  viewerId: string | null | undefined,
  targetUserId: string
): Promise<FollowRelationship> {
  if (!viewerId || viewerId === targetUserId) {
    return { isFollowing: false, isPending: false, isFollowedBy: false };
  }

  // 1. Viewer -> Target
  const viewerToTarget = await db
    .select({
      status: schema.follows.status,
    })
    .from(schema.follows)
    .where(
      and(
        eq(schema.follows.followerId, viewerId),
        eq(schema.follows.followingId, targetUserId)
      )
    )
    .limit(1);

  // 2. Target -> Viewer
  const targetToViewer = await db
    .select({
      status: schema.follows.status,
    })
    .from(schema.follows)
    .where(
      and(
        eq(schema.follows.followerId, targetUserId),
        eq(schema.follows.followingId, viewerId),
        eq(schema.follows.status, "accepted")
      )
    )
    .limit(1);

  const status = viewerToTarget[0]?.status;

  return {
    isFollowing: status === "accepted",
    isPending: status === "pending",
    isFollowedBy: targetToViewer.length > 0,
  };
}

/**
 * Get follower & following counts for a user (accepted only, excluding suspended users)
 */
export async function getFollowCounts(
  userId: string
): Promise<{ followersCount: number; followingCount: number }> {
  const [followersRes, followingRes] = await Promise.all([
    db
      .select({ count: count() })
      .from(schema.follows)
      .innerJoin(
        schema.profiles,
        eq(schema.follows.followerId, schema.profiles.id)
      )
      .where(
        and(
          eq(schema.follows.followingId, userId),
          eq(schema.follows.status, "accepted"),
          eq(schema.profiles.isSuspended, false)
        )
      ),
    db
      .select({ count: count() })
      .from(schema.follows)
      .innerJoin(
        schema.profiles,
        eq(schema.follows.followingId, schema.profiles.id)
      )
      .where(
        and(
          eq(schema.follows.followerId, userId),
          eq(schema.follows.status, "accepted"),
          eq(schema.profiles.isSuspended, false)
        )
      ),
  ]);

  return {
    followersCount: followersRes[0]?.count || 0,
    followingCount: followingRes[0]?.count || 0,
  };
}

/**
 * Get list of incoming pending follow requests for a user
 */
export async function getPendingFollowRequests(
  userId: string
): Promise<PendingFollowRequest[]> {
  const rows = await db
    .select({
      id: schema.follows.id,
      followerId: schema.follows.followerId,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      createdAt: schema.follows.createdAt,
    })
    .from(schema.follows)
    .innerJoin(
      schema.profiles,
      eq(schema.follows.followerId, schema.profiles.id)
    )
    .where(
      and(
        eq(schema.follows.followingId, userId),
        eq(schema.follows.status, "pending"),
        eq(schema.profiles.isSuspended, false)
      )
    )
    .orderBy(desc(schema.follows.createdAt));

  return rows;
}

/**
 * Get list of followers for a user
 */
export async function getFollowersList(
  targetUserId: string
): Promise<FollowUserItem[]> {
  const rows = await db
    .select({
      id: schema.follows.id,
      userId: schema.profiles.id,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      isPrivate: schema.profiles.isPrivate,
      createdAt: schema.follows.createdAt,
    })
    .from(schema.follows)
    .innerJoin(
      schema.profiles,
      eq(schema.follows.followerId, schema.profiles.id)
    )
    .where(
      and(
        eq(schema.follows.followingId, targetUserId),
        eq(schema.follows.status, "accepted"),
        eq(schema.profiles.isSuspended, false)
      )
    )
    .orderBy(desc(schema.follows.createdAt));

  return rows;
}

/**
 * Get list of users followed by target user
 */
export async function getFollowingList(
  targetUserId: string
): Promise<FollowUserItem[]> {
  const rows = await db
    .select({
      id: schema.follows.id,
      userId: schema.profiles.id,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      isPrivate: schema.profiles.isPrivate,
      createdAt: schema.follows.createdAt,
    })
    .from(schema.follows)
    .innerJoin(
      schema.profiles,
      eq(schema.follows.followingId, schema.profiles.id)
    )
    .where(
      and(
        eq(schema.follows.followerId, targetUserId),
        eq(schema.follows.status, "accepted"),
        eq(schema.profiles.isSuspended, false)
      )
    )
    .orderBy(desc(schema.follows.createdAt));

  return rows;
}

export interface SuggestedProfile {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarColor: string;
  followerCount: number;
}

/**
 * Minimal read-only query to get suggested public profiles to follow.
 * Excludes self, already-followed or pending users, blocked/blocker users, and suspended accounts.
 */
export async function getSuggestedProfiles(
  viewerId?: string | null,
  limit = 5
): Promise<SuggestedProfile[]> {
  try {
    const excludeIds = new Set<string>();
    if (viewerId) {
      excludeIds.add(viewerId);

      // Exclude already-followed or pending targets
      const existingFollows = await db
        .select({ followingId: schema.follows.followingId })
        .from(schema.follows)
        .where(eq(schema.follows.followerId, viewerId));
      for (const row of existingFollows) {
        excludeIds.add(row.followingId);
      }

      // Exclude blocked or blocking users
      const blockedRows = await db
        .select({
          blockerId: schema.blocks.blockerId,
          blockedId: schema.blocks.blockedId,
        })
        .from(schema.blocks)
        .where(
          or(
            eq(schema.blocks.blockerId, viewerId),
            eq(schema.blocks.blockedId, viewerId)
          )
        );
      for (const row of blockedRows) {
        excludeIds.add(row.blockerId);
        excludeIds.add(row.blockedId);
      }
    }

    // Query non-private, non-suspended profiles
    const profilesQuery = db
      .select({
        id: schema.profiles.id,
        username: schema.profiles.username,
        displayName: schema.profiles.displayName,
        bio: schema.profiles.bio,
        avatarColor: schema.profiles.avatarColor,
      })
      .from(schema.profiles)
      .where(
        and(
          eq(schema.profiles.isPrivate, false),
          eq(schema.profiles.isSuspended, false)
        )
      )
      .orderBy(desc(schema.profiles.createdAt))
      .limit(limit + excludeIds.size);

    const candidates = await profilesQuery;
    const filtered = candidates
      .filter((p) => !excludeIds.has(p.id))
      .slice(0, limit);

    // Fetch follower counts for the final candidates
    const results = await Promise.all(
      filtered.map(async (p) => {
        const counts = await getFollowCounts(p.id);
        return {
          ...p,
          followerCount: counts.followersCount,
        };
      })
    );

    return results;
  } catch (err) {
    logger.error("Error fetching suggested profiles", err);
    return [];
  }
}
