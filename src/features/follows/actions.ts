"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  followUserSchema,
  unfollowUserSchema,
  respondFollowRequestSchema,
} from "@/lib/validation/social";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { createNotification } from "@/features/notifications/queries";
import { requireActiveUser } from "@/lib/auth/active-user";
import { logger } from "@/lib/logger";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

/**
 * Follow a user (immediate if public, pending request if private)
 */
export async function followUserAction(
  input: unknown
): Promise<ActionResponse<{ status: "pending" | "accepted" }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return {
        success: false,
        error: guard.error,
        code: guard.code,
      };
    }
    const session = guard.user;

    const parseResult = followUserSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid follow request",
      };
    }

    const { targetUserId } = parseResult.data;

    // Self-follow rejection
    if (targetUserId === session.user.id) {
      return {
        success: false,
        error: "You cannot follow yourself.",
      };
    }

    // Rate limiting: 40 follow actions / 10 minutes per user
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:follows`,
      maxAttempts: 40,
      windowMs: 10 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error: "Rate limit exceeded. Please wait a moment before following.",
      };
    }

    // Verify target user exists and get privacy setting
    const targetProfiles = await db
      .select({
        id: schema.profiles.id,
        username: schema.profiles.username,
        isPrivate: schema.profiles.isPrivate,
        isSuspended: schema.profiles.isSuspended,
      })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, targetUserId))
      .limit(1);

    const targetUser = targetProfiles[0];
    if (!targetUser) {
      return {
        success: false,
        error: "User not found.",
      };
    }

    if (targetUser.isSuspended) {
      return {
        success: false,
        error: "This account is unavailable.",
      };
    }

    // Determine status based on target's profile privacy
    const followStatus: "pending" | "accepted" = targetUser.isPrivate
      ? "pending"
      : "accepted";

    // Insert or update on conflict
    const existing = await db
      .select({ id: schema.follows.id, status: schema.follows.status })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, session.user.id),
          eq(schema.follows.followingId, targetUserId)
        )
      )
      .limit(1);

    let followId: string;

    if (existing.length > 0) {
      followId = existing[0].id;
      if (existing[0].status === followStatus) {
        return {
          success: true,
          data: { status: followStatus },
        };
      }
      await db
        .update(schema.follows)
        .set({
          status: followStatus,
          createdAt: new Date(),
          respondedAt: followStatus === "accepted" ? new Date() : null,
        })
        .where(eq(schema.follows.id, existing[0].id));
    } else {
      const [inserted] = await db
        .insert(schema.follows)
        .values({
          followerId: session.user.id,
          followingId: targetUserId,
          status: followStatus,
          createdAt: new Date(),
          respondedAt: followStatus === "accepted" ? new Date() : null,
        })
        .returning({ id: schema.follows.id });
      followId = inserted.id;
    }

    // Create In-App Notification for target user
    await createNotification({
      recipientId: targetUserId,
      actorId: session.user.id,
      type: followStatus === "pending" ? "follow_request" : "new_follower",
      followId,
    });

    revalidatePath(`/u/${targetUser.username}`);
    revalidatePath(`/u/${session.profile.username}`);
    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: { status: followStatus },
    };
  } catch (err) {
    logger.error("followUserAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while following user.",
    };
  }
}

/**
 * Unfollow a user or cancel a pending follow request
 */
export async function unfollowUserAction(
  input: unknown
): Promise<ActionResponse<{ unfollowed: boolean }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return {
        success: false,
        error: guard.error,
        code: guard.code,
      };
    }
    const session = guard.user;

    const parseResult = unfollowUserSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid request",
      };
    }

    const { targetUserId } = parseResult.data;

    await db
      .delete(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, session.user.id),
          eq(schema.follows.followingId, targetUserId)
        )
      );

    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: { unfollowed: true },
    };
  } catch (err) {
    logger.error("unfollowUserAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while unfollowing.",
    };
  }
}

/**
 * Respond to an incoming follow request (accept or deny)
 */
export async function respondFollowRequestAction(
  input: unknown
): Promise<ActionResponse<{ accepted: boolean }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return {
        success: false,
        error: guard.error,
        code: guard.code,
      };
    }
    const session = guard.user;

    const parseResult = respondFollowRequestSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid request",
      };
    }

    const { followId, accept } = parseResult.data;

    // Verify the request exists and is directed to the current user
    const request = await db
      .select({
        id: schema.follows.id,
        followerId: schema.follows.followerId,
        followingId: schema.follows.followingId,
      })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.id, followId),
          eq(schema.follows.followingId, session.user.id)
        )
      )
      .limit(1);

    if (request.length === 0) {
      return {
        success: false,
        error: "Follow request not found or unauthorized.",
      };
    }

    if (accept) {
      // Refuse targeting a suspended user (cannot accept follow request from suspended requester)
      const [follower] = await db
        .select({ isSuspended: schema.profiles.isSuspended })
        .from(schema.profiles)
        .where(eq(schema.profiles.id, request[0].followerId))
        .limit(1);

      if (follower?.isSuspended) {
        return {
          success: false,
          error: "This account is unavailable.",
        };
      }

      await db
        .update(schema.follows)
        .set({
          status: "accepted",
          respondedAt: new Date(),
        })
        .where(eq(schema.follows.id, followId));

      // Notify the original follower that their request was accepted
      await createNotification({
        recipientId: request[0].followerId,
        actorId: session.user.id,
        type: "follow_accepted",
        followId,
      });
    } else {
      await db.delete(schema.follows).where(eq(schema.follows.id, followId));
    }

    revalidatePath("/settings");
    revalidatePath(`/u/${session.profile.username}`);
    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: { accepted: accept },
    };
  } catch (err) {
    logger.error("respondFollowRequestAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while responding to follow request.",
    };
  }
}
