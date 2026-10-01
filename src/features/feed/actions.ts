"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { getGlobalFeed, FeedResult } from "./queries";
import { feedQuerySchema } from "@/lib/validation/social";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, eq, gt } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Server action to share a title's verdict to the global community feed
 */
export async function shareVerdictToFeedAction(input: {
  titleId: string;
}): Promise<ActionResponse<{ postId: string }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required to share to feed.",
      };
    }

    const { titleId } = input;
    if (!titleId) {
      return {
        success: false,
        error: "Title ID is required.",
      };
    }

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
    console.error("shareVerdictToFeedAction error:", err);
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

    const { cursor, limit } = parseResult.data;
    const session = await getCurrentUser();

    const result = await getGlobalFeed({
      cursor,
      limit,
      viewerId: session?.user.id || null,
    });

    return {
      success: true,
      data: result,
    };
  } catch (err) {
    console.error("loadMoreFeedAction error:", err);
    return {
      success: false,
      error: "Failed to load more posts.",
    };
  }
}
