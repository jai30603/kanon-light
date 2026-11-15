"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createReviewSchema,
  deleteReviewSchema,
  toggleReviewLikeSchema,
  shareReviewToFeedSchema,
} from "@/lib/validation/ratings";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { createNotification } from "@/features/notifications/queries";
import { isAdmin } from "@/features/admin/auth";
import { requireActiveUser } from "@/lib/auth/active-user";
import { logger } from "@/lib/logger";
import { assertWritableTitle } from "@/features/catalog/queries";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

export async function createReviewAction(
  input: unknown
): Promise<
  ActionResponse<{ reviewId: string; verdict: number; sharedToFeed: boolean }>
> {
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

    const parseResult = createReviewSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid review data",
      };
    }

    const {
      titleId,
      body,
      containsSpoilers,
      verdict: formVerdict,
      shareToFeed = true,
    } = parseResult.data;

    // Rate limit: 20 review actions / hour per user
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:reviews`,
      maxAttempts: 20,
      windowMs: 60 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error:
          "Rate limit exceeded. Please wait a moment before writing another review.",
      };
    }

    // Verify title exists and is writable (publishable)
    const writable = await assertWritableTitle(titleId);
    if (!writable.ok) {
      return { success: false, error: writable.error };
    }

    // 1. Check existing rating for this title
    const [existingRating] = await db
      .select({ verdict: schema.ratings.verdict })
      .from(schema.ratings)
      .where(
        and(
          eq(schema.ratings.userId, session.user.id),
          eq(schema.ratings.titleId, titleId)
        )
      )
      .limit(1);

    let activeVerdict = existingRating?.verdict;

    // 2. If no rating exists, create one using form verdict if provided
    if (!activeVerdict) {
      if (!formVerdict) {
        return {
          success: false,
          error:
            "You must choose a verdict rating before submitting your review.",
        };
      }

      await db
        .insert(schema.ratings)
        .values({
          userId: session.user.id,
          titleId,
          verdict: formVerdict,
        })
        .onConflictDoUpdate({
          target: [schema.ratings.userId, schema.ratings.titleId],
          set: {
            verdict: formVerdict,
            updatedAt: new Date(),
          },
        });

      activeVerdict = formVerdict;
    } else if (formVerdict && formVerdict !== activeVerdict) {
      // Update existing rating to match form selection if changed
      await db
        .update(schema.ratings)
        .set({
          verdict: formVerdict,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.ratings.userId, session.user.id),
            eq(schema.ratings.titleId, titleId)
          )
        );

      activeVerdict = formVerdict;
    }

    // 3. Upsert review (enforce 1 review per user per title)
    const [insertedReview] = await db
      .insert(schema.reviews)
      .values({
        userId: session.user.id,
        titleId,
        verdict: activeVerdict,
        body,
        containsSpoilers,
      })
      .onConflictDoUpdate({
        target: [schema.reviews.userId, schema.reviews.titleId],
        set: {
          verdict: activeVerdict,
          body,
          containsSpoilers,
          updatedAt: new Date(),
        },
      })
      .returning({ id: schema.reviews.id });

    // 4. Opt-in: Create timeline post ONLY if shareToFeed is true
    let sharedToFeed = false;
    if (shareToFeed && insertedReview?.id) {
      // Ensure no duplicate post exists for this review
      const [existingPost] = await db
        .select({ id: schema.posts.id })
        .from(schema.posts)
        .where(eq(schema.posts.reviewId, insertedReview.id))
        .limit(1);

      if (!existingPost) {
        await db.insert(schema.posts).values({
          userId: session.user.id,
          postType: "review",
          reviewId: insertedReview.id,
        });
        sharedToFeed = true;
      }
    }

    revalidatePath(`/title/[slug]`, "page");
    revalidatePath(`/u/${session.profile.username}`, "page");
    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: {
        reviewId: insertedReview.id,
        verdict: activeVerdict,
        sharedToFeed,
      },
    };
  } catch (error) {
    logger.error("createReviewAction error", error);
    return {
      success: false,
      error: "Failed to publish review. Please try again.",
    };
  }
}

/**
 * Share an existing unshared review to the Community feed
 */
export async function shareReviewToFeedAction(
  input: unknown
): Promise<ActionResponse<{ shared: boolean }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }
    const session = guard.user;

    const parseResult = shareReviewToFeedSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid review ID",
      };
    }

    const { reviewId } = parseResult.data;

    // Verify review exists and belongs to current user
    const [review] = await db
      .select({ id: schema.reviews.id, userId: schema.reviews.userId })
      .from(schema.reviews)
      .where(
        and(
          eq(schema.reviews.id, reviewId),
          eq(schema.reviews.userId, session.user.id)
        )
      )
      .limit(1);

    if (!review) {
      return {
        success: false,
        error: "Review not found or unauthorized.",
      };
    }

    // Check if post already exists
    const [existingPost] = await db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .where(eq(schema.posts.reviewId, reviewId))
      .limit(1);

    if (!existingPost) {
      await db.insert(schema.posts).values({
        userId: session.user.id,
        postType: "review",
        reviewId: review.id,
      });
    }

    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: { shared: true },
    };
  } catch (err) {
    logger.error("shareReviewToFeedAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while sharing review.",
    };
  }
}

export async function deleteReviewAction(
  input: unknown
): Promise<ActionResponse<{ deleted: boolean }>> {
  try {
    const guard = await requireActiveUser({
      allowlistedAction: "delete_review",
    });
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }
    const session = guard.user;

    const parseResult = deleteReviewSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input",
      };
    }

    const { reviewId } = parseResult.data;

    const callerIsAdmin = await isAdmin(session.user.id);
    const deleteWhere = callerIsAdmin
      ? eq(schema.reviews.id, reviewId)
      : and(
          eq(schema.reviews.id, reviewId),
          eq(schema.reviews.userId, session.user.id)
        );

    // Delete review (leaves user's rating untouched)
    await db.delete(schema.reviews).where(deleteWhere);

    revalidatePath(`/title/[slug]`, "page");
    revalidatePath(`/u/${session.profile.username}`, "page");
    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return { success: true, data: { deleted: true } };
  } catch (error) {
    logger.error("deleteReviewAction error", error);
    return { success: false, error: "Failed to delete review." };
  }
}

export async function toggleReviewLikeAction(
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

    const parseResult = toggleReviewLikeSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input",
      };
    }

    const { reviewId } = parseResult.data;

    // Check review existence and owner
    const [targetReview] = await db
      .select({
        id: schema.reviews.id,
        userId: schema.reviews.userId,
        titleId: schema.reviews.titleId,
        likeCount: schema.reviews.likeCount,
      })
      .from(schema.reviews)
      .where(eq(schema.reviews.id, reviewId))
      .limit(1);

    if (!targetReview) {
      return { success: false, error: "Review not found." };
    }

    // Block liking own review server-side
    if (targetReview.userId === session.user.id) {
      return { success: false, error: "You cannot like your own review." };
    }

    // Check if like exists
    const [existingLike] = await db
      .select()
      .from(schema.reviewLikes)
      .where(
        and(
          eq(schema.reviewLikes.userId, session.user.id),
          eq(schema.reviewLikes.reviewId, reviewId)
        )
      )
      .limit(1);

    let liked = false;
    if (existingLike) {
      // Remove like
      await db
        .delete(schema.reviewLikes)
        .where(
          and(
            eq(schema.reviewLikes.userId, session.user.id),
            eq(schema.reviewLikes.reviewId, reviewId)
          )
        );
      liked = false;
    } else {
      // Insert like
      await db.insert(schema.reviewLikes).values({
        userId: session.user.id,
        reviewId,
      });
      liked = true;

      // Create In-App Notification for review owner
      await createNotification({
        recipientId: targetReview.userId,
        actorId: session.user.id,
        type: "review_like",
        reviewId: targetReview.id,
        titleId: targetReview.titleId,
      });
    }

    // Query refreshed likeCount
    const [refreshedReview] = await db
      .select({ likeCount: schema.reviews.likeCount })
      .from(schema.reviews)
      .where(eq(schema.reviews.id, reviewId))
      .limit(1);

    return {
      success: true,
      data: {
        liked,
        likeCount: refreshedReview?.likeCount ?? 0,
      },
    };
  } catch (error) {
    logger.error("toggleReviewLikeAction error", error);
    return { success: false, error: "Failed to update review like." };
  }
}
