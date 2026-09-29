import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, count, desc } from "drizzle-orm";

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
 * Get follower & following counts for a user (accepted only)
 */
export async function getFollowCounts(
  userId: string
): Promise<{ followersCount: number; followingCount: number }> {
  const [followersRes, followingRes] = await Promise.all([
    db
      .select({ count: count() })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followingId, userId),
          eq(schema.follows.status, "accepted")
        )
      ),
    db
      .select({ count: count() })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, userId),
          eq(schema.follows.status, "accepted")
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
        eq(schema.follows.status, "pending")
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
        eq(schema.follows.status, "accepted")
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
        eq(schema.follows.status, "accepted")
      )
    )
    .orderBy(desc(schema.follows.createdAt));

  return rows;
}
