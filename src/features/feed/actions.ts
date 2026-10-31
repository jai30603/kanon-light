"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { getGlobalFeed, FeedResult } from "./queries";
import {
  feedQuerySchema,
  newPostsCountQuerySchema,
  markFeedCaughtUpSchema,
  createTextPostSchema,
  deleteTextPostSchema,
  togglePostLikeSchema,
  shareVerdictToFeedSchema,
} from "@/lib/validation/social";
import { checkRateLimit } from "@/lib/rate-limit";
import { isAdmin } from "@/features/admin/auth";
import { requireActiveUser } from "@/lib/auth/active-user";
import {
  capNewPostsCount,
  computeRatchetedFeedSeenAt,
  decodeFeedCursor,
} from "./rules";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, eq, gt, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { resolvePostLikeNotification } from "./rules";
import { logger } from "@/lib/logger";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

/**
 * Server action to create a text status update post (tweet-like)
 */
export async function createTextPostAction(
  input: unknown
): Promise<ActionResponse<{ postId: string }>> {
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

    const parseResult = createTextPostSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid post content",
      };
    }

    const { body } = parseResult.data;

    // Rate limiting: 30 text posts / 10 mins
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:text_post`,
      maxAttempts: 30,
      windowMs: 10 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error:
          "Rate limit exceeded. Please wait a moment before posting again.",
      };
    }

    const [inserted] = await db
      .insert(schema.posts)
      .values({
        userId: session.user.id,
        postType: "text_post",
        body,
      })
      .returning({ id: schema.posts.id });

    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: { postId: inserted.id },
    };
  } catch (err) {
    logger.error("createTextPostAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while publishing your post.",
    };
  }
}

/**
 * Server action to delete a text post (owner only)
 */
export async function deleteTextPostAction(
  input: unknown
): Promise<ActionResponse<{ deleted: boolean }>> {
  try {
    const guard = await requireActiveUser({
      allowlistedAction: "delete_post",
    });
    if (!guard.ok) {
      return {
        success: false,
        error: guard.error,
        code: guard.code,
      };
    }
    const session = guard.user;

    const parseResult = deleteTextPostSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid post ID",
      };
    }

    const { postId } = parseResult.data;

    const callerIsAdmin = await isAdmin(session.user.id);
    const deleteWhere = callerIsAdmin
      ? eq(schema.posts.id, postId)
      : and(
          eq(schema.posts.id, postId),
          eq(schema.posts.userId, session.user.id),
          eq(schema.posts.postType, "text_post")
        );

    await db.delete(schema.posts).where(deleteWhere);

    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: { deleted: true },
    };
  } catch (err) {
    logger.error("deleteTextPostAction error", err);
    return {
      success: false,
      error: "Failed to delete post.",
    };
  }
}

/**
 * Universal like/unlike for non-review post types (text_post, collection_share, verdict_share)
 */
export async function togglePostLikeAction(
  input: unknown
): Promise<ActionResponse<{ liked: boolean; likeCount: number }>> {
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

    const parseResult = togglePostLikeSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid post ID",
      };
    }

    const { postId } = parseResult.data;

    // Rate limiting: 60 like actions / 10 mins
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:post_likes`,
      maxAttempts: 60,
      windowMs: 10 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error: "Rate limit exceeded. Please wait a moment.",
      };
    }

    // Check post existence and verify not review post
    const [targetPost] = await db
      .select({
        id: schema.posts.id,
        userId: schema.posts.userId,
        postType: schema.posts.postType,
        likeCount: schema.posts.likeCount,
      })
      .from(schema.posts)
      .where(eq(schema.posts.id, postId))
      .limit(1);

    if (!targetPost) {
      return { success: false, error: "Post not found." };
    }

    // Reviews use review_likes, not post_likes
    if (targetPost.postType === "review") {
      return {
        success: false,
        error: "Review posts must use the review like system.",
      };
    }

    // Disallow self-like
    if (targetPost.userId === session.user.id) {
      return {
        success: false,
        error: "You cannot like your own post.",
      };
    }

    // Check if like exists
    const [existingLike] = await db
      .select()
      .from(schema.postLikes)
      .where(
        and(
          eq(schema.postLikes.userId, session.user.id),
          eq(schema.postLikes.postId, postId)
        )
      )
      .limit(1);

    let liked = false;
    if (existingLike) {
      await db
        .delete(schema.postLikes)
        .where(
          and(
            eq(schema.postLikes.userId, session.user.id),
            eq(schema.postLikes.postId, postId)
          )
        );
      liked = false;
    } else {
      await db.insert(schema.postLikes).values({
        userId: session.user.id,
        postId,
      });
      liked = true;

      // In-app notification for post author
      const notif = resolvePostLikeNotification({
        actorId: session.user.id,
        postAuthorId: targetPost.userId,
      });

      if (notif.shouldNotify && notif.recipientId) {
        await db
          .insert(schema.notifications)
          .values({
            recipientId: notif.recipientId,
            actorId: session.user.id,
            type: "post_like",
            postId,
          })
          .onConflictDoNothing();
      }
    }

    // Query refreshed likeCount
    const [refreshedPost] = await db
      .select({ likeCount: schema.posts.likeCount })
      .from(schema.posts)
      .where(eq(schema.posts.id, postId))
      .limit(1);

    return {
      success: true,
      data: {
        liked,
        likeCount: refreshedPost?.likeCount ?? 0,
      },
    };
  } catch (err) {
    logger.error("togglePostLikeAction error", err);
    return {
      success: false,
      error: "Failed to update like status.",
    };
  }
}

/**
 * Server action to share a title's verdict to the global community feed
 */
export async function shareVerdictToFeedAction(
  input: unknown
): Promise<ActionResponse<{ postId: string }>> {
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

    const parseResult = shareVerdictToFeedSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error:
          parseResult.error.issues[0]?.message ||
          "Invalid verdict share parameters.",
      };
    }
    const { titleId } = parseResult.data;

    // 1. Must have rated before sharing
    const ratingRow = await db
      .select({ verdict: schema.ratings.verdict })
      .from(schema.ratings)
      .where(
        and(
          eq(schema.ratings.userId, session.user.id),
          eq(schema.ratings.titleId, titleId)
        )
      )
      .limit(1);

    if (!ratingRow[0]) {
      return {
        success: false,
        error: "You must rate this title first before sharing your verdict.",
      };
    }

    // 2. Anti-spam check: 1 verdict share per title per user per rolling 24 hours
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentShares = await db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .where(
        and(
          eq(schema.posts.userId, session.user.id),
          eq(schema.posts.sharedTitleId, titleId),
          eq(schema.posts.postType, "verdict_share"),
          gt(schema.posts.createdAt, oneDayAgo)
        )
      )
      .limit(1);

    if (recentShares.length > 0) {
      return {
        success: false,
        error:
          "You have already shared your verdict for this title recently. You can share it again tomorrow.",
      };
    }

    // 3. Create post
    const [inserted] = await db
      .insert(schema.posts)
      .values({
        userId: session.user.id,
        postType: "verdict_share",
        sharedTitleId: titleId,
      })
      .returning({ id: schema.posts.id });

    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: { postId: inserted.id },
    };
  } catch (err) {
    logger.error("shareVerdictToFeedAction error", err);
    return {
      success: false,
      error: "Failed to share verdict to feed.",
    };
  }
}

/**
 * Server action to fetch next page of feed posts
 */
export async function loadMoreFeedAction(
  input: unknown
): Promise<ActionResponse<FeedResult>> {
  try {
    const parseResult = feedQuerySchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: "Invalid feed pagination parameters.",
      };
    }

    const { cursor, limit, postType } = parseResult.data;
    const session = await getCurrentUser();
    const isAuthenticated = Boolean(session?.user.id);

    // Guests must never be able to paginate with a cursor
    if (!isAuthenticated && cursor) {
      return {
        success: true,
        data: {
          posts: [],
          nextCursor: null,
          hasMore: false,
          isGuestLocked: true,
        },
      };
    }

    // Strictly validate pagination cursor for authenticated users
    if (isAuthenticated && cursor) {
      const parsed = decodeFeedCursor(cursor);
      if (!parsed) {
        return {
          success: false,
          error: "Invalid pagination cursor.",
        };
      }
    }

    const result = await getGlobalFeed({
      cursor: isAuthenticated ? cursor : undefined,
      limit,
      viewerId: session?.user.id || null,
      postType,
    });

    return {
      success: true,
      data: result,
    };
  } catch (err) {
    logger.error("loadMoreFeedAction error", err);
    return {
      success: false,
      error: "Failed to load more posts.",
    };
  }
}

/**
 * Server action to count new visible posts published since the newest currently displayed post.
 * Excludes the viewer's own posts and caps at 99.
 */
export async function getNewPostsCountAction(
  input: unknown
): Promise<ActionResponse<{ count: number }>> {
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

    const parseResult = newPostsCountQuerySchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: "Invalid query parameters for new posts count.",
      };
    }

    const { newestPostCreatedAt, newestPostId } = parseResult.data;
    const viewerId = session.user.id;

    // Visibility condition: exclude own posts, exclude blocked
    const visibilityCondition = and(
      ne(schema.posts.userId, viewerId),
      or(
        eq(schema.profiles.isPrivate, false),
        sql`EXISTS (
          SELECT 1 FROM ${schema.follows}
          WHERE ${schema.follows.followingId} = ${schema.posts.userId}
            AND ${schema.follows.followerId} = ${viewerId}
            AND ${schema.follows.status} = 'accepted'
        )`
      ),
      sql`NOT EXISTS (
        SELECT 1 FROM ${schema.blocks}
        WHERE (${schema.blocks.blockerId} = ${viewerId} AND ${schema.blocks.blockedId} = ${schema.posts.userId})
           OR (${schema.blocks.blockerId} = ${schema.posts.userId} AND ${schema.blocks.blockedId} = ${viewerId})
      )`
    );

    // Strictly newer than (newestPostCreatedAt, newestPostId)
    const newerCondition = sql`(${schema.posts.createdAt}, ${schema.posts.id}) > (${newestPostCreatedAt}, ${newestPostId}::uuid)`;

    // Limit to 100 rows to cap at 99 efficiently without scanning the entire table
    const newerPosts = await db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
      .where(and(visibilityCondition, newerCondition))
      .limit(100);

    const count = capNewPostsCount(newerPosts.length);

    return {
      success: true,
      data: { count },
    };
  } catch (err) {
    logger.error("getNewPostsCountAction error", err);
    return {
      success: false,
      error: "Failed to get new posts count.",
    };
  }
}

/**
 * Server action to ratchet viewer's feed_seen_at timestamp forward when caught-up divider is viewed.
 * Validates post visibility and ratchets forward up to now().
 */
export async function markFeedCaughtUpAction(
  input: unknown
): Promise<ActionResponse<{ feedSeenAt: string }>> {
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

    const parseResult = markFeedCaughtUpSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: "Invalid post ID format.",
      };
    }

    const { newestShownPostId } = parseResult.data;
    const viewerId = session.user.id;

    // Look up target post and verify existence & visibility
    const [targetPost] = await db
      .select({
        id: schema.posts.id,
        userId: schema.posts.userId,
        createdAt: schema.posts.createdAt,
        isPrivate: schema.profiles.isPrivate,
        isSuspended: schema.profiles.isSuspended,
      })
      .from(schema.posts)
      .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
      .where(
        and(
          eq(schema.posts.id, newestShownPostId),
          eq(schema.profiles.isSuspended, false)
        )
      )
      .limit(1);

    if (!targetPost) {
      return {
        success: false,
        error: "Post not found or not visible.",
      };
    }

    // If private, ensure viewer is accepted follower or author
    if (targetPost.isPrivate && targetPost.userId !== viewerId) {
      const [follow] = await db
        .select({ id: schema.follows.id })
        .from(schema.follows)
        .where(
          and(
            eq(schema.follows.followerId, viewerId),
            eq(schema.follows.followingId, targetPost.userId),
            eq(schema.follows.status, "accepted")
          )
        )
        .limit(1);

      if (!follow) {
        return {
          success: false,
          error: "Post not accessible to viewer.",
        };
      }
    }

    // Get viewer's current feed_seen_at
    const [viewerProfile] = await db
      .select({ feedSeenAt: schema.profiles.feedSeenAt })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, viewerId))
      .limit(1);

    const ratcheted = computeRatchetedFeedSeenAt(
      viewerProfile?.feedSeenAt,
      targetPost.createdAt
    );

    await db
      .update(schema.profiles)
      .set({ feedSeenAt: ratcheted })
      .where(eq(schema.profiles.id, viewerId));

    return {
      success: true,
      data: { feedSeenAt: ratcheted.toISOString() },
    };
  } catch (err) {
    logger.error("markFeedCaughtUpAction error", err);
    return {
      success: false,
      error: "Failed to mark feed caught up.",
    };
  }
}
