"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { getGlobalFeed, FeedResult } from "./queries";
import { feedQuerySchema } from "@/lib/validation/social";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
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
