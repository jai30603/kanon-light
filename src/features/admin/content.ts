"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "./auth";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, count, and, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deleteReviewAction } from "@/features/reviews/actions";
import { deleteTextPostAction } from "@/features/feed/actions";
import { deleteCollectionAction } from "@/features/collections/actions";
import { deleteMessageAction } from "@/features/chats/actions";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Admin action to delete any review (bypassing normal user ownership check).
 */
export async function adminDeleteReview(
  reviewId: string
): Promise<ActionResponse<{ deleted: boolean }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  return deleteReviewAction({ reviewId });
}

/**
 * Admin action to delete any post (bypassing normal user ownership check).
 */
export async function adminDeletePost(
  postId: string
): Promise<ActionResponse<{ deleted: boolean }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  return deleteTextPostAction({ postId });
}

/**
 * Admin action to delete any collection (bypassing normal user ownership check).
 */
export async function adminDeleteCollection(
  collectionId: string
): Promise<ActionResponse<{ deleted: boolean }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  return deleteCollectionAction({ collectionId });
}

/**
 * Admin action to delete any chat message (bypassing normal sender check).
 */
export async function adminDeleteMessage(
  messageId: string
): Promise<ActionResponse<{ deleted: boolean }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const res = await deleteMessageAction({ messageId });
  return {
    success: res.success,
    data: res.data,
    error: res.error,
  };
}

/**
 * Admin action to delete any comment by UUID.
 */
export async function adminDeleteComment(
  commentId: string
): Promise<ActionResponse<{ deleted: boolean }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const { deleteCommentAction } = await import("@/features/comments/actions");
  const res = await deleteCommentAction({ commentId });
  return {
    success: res.success,
    data: res.data ? { deleted: res.data.deleted } : undefined,
    error: res.error,
  };
}

/**
 * Admin action to lock or unlock comments on a review.
 */
export async function adminToggleReviewCommentsLock(
  reviewId: string,
  locked: boolean
): Promise<ActionResponse<{ locked: boolean }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const { toggleCommentsAdminLockedAction } =
    await import("@/features/comments/actions");
  return toggleCommentsAdminLockedAction({
    targetType: "review",
    targetId: reviewId,
    locked,
  });
}

/**
 * Admin action to lock or unlock comments on a collection.
 */
export async function adminToggleCollectionCommentsLock(
  collectionId: string,
  locked: boolean
): Promise<ActionResponse<{ locked: boolean }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  const { toggleCommentsAdminLockedAction } =
    await import("@/features/comments/actions");
  return toggleCommentsAdminLockedAction({
    targetType: "collection",
    targetId: collectionId,
    locked,
  });
}

/**
 * Admin action: Hide or Unhide a collection from the public collections directory.
 */
export async function adminToggleCollectionDirectoryHidden(
  collectionId: string,
  hidden: boolean
): Promise<ActionResponse<{ hidden: boolean }>> {
  try {
    const session = await getCurrentUser();
    if (!session?.user) {
      return { success: false, error: "Authentication required." };
    }

    const callerIsAdmin = await isAdmin(session.user.id);
    if (!callerIsAdmin) {
      return {
        success: false,
        error: "Forbidden: Administrative access required.",
      };
    }

    const uuidParsed = z.string().uuid().safeParse(collectionId);
    if (!uuidParsed.success) {
      return { success: false, error: "Invalid collection ID format." };
    }

    const [existing] = await db
      .select({ id: schema.collections.id })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!existing) {
      return { success: false, error: "Collection not found." };
    }

    await db
      .update(schema.collections)
      .set({
        adminHiddenFromDirectory: hidden,
        updatedAt: new Date(),
      })
      .where(eq(schema.collections.id, collectionId));

    revalidatePath("/admin/content");
    revalidatePath("/collections");
    revalidatePath(`/collections/${collectionId}`);

    return { success: true, data: { hidden } };
  } catch (err) {
    console.error("adminToggleCollectionDirectoryHidden error:", err);
    return {
      success: false,
      error: "Failed to update collection directory hidden status.",
    };
  }
}

/**
 * Admin action: Feature or Unfeature a collection on the directory (max 6).
 */
export async function adminToggleCollectionFeatured(
  collectionId: string,
  featured: boolean
): Promise<ActionResponse<{ featured: boolean }>> {
  try {
    const session = await getCurrentUser();
    if (!session?.user) {
      return { success: false, error: "Authentication required." };
    }

    const callerIsAdmin = await isAdmin(session.user.id);
    if (!callerIsAdmin) {
      return {
        success: false,
        error: "Forbidden: Administrative access required.",
      };
    }

    const uuidParsed = z.string().uuid().safeParse(collectionId);
    if (!uuidParsed.success) {
      return { success: false, error: "Invalid collection ID format." };
    }

    const [existing] = await db
      .select({ id: schema.collections.id })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!existing) {
      return { success: false, error: "Collection not found." };
    }

    if (featured) {
      // Enforce max 6 featured collections server-side
      const [countResult] = await db
        .select({ total: count() })
        .from(schema.collections)
        .where(
          and(
            ne(schema.collections.id, collectionId),
            sql`${schema.collections.featuredAt} IS NOT NULL`
          )
        );

      const activeFeaturedCount = countResult?.total ?? 0;

      if (activeFeaturedCount >= 6) {
        return {
          success: false,
          error:
            "Maximum of 6 featured collections reached. Please unfeature an existing collection first.",
        };
      }

      await db
        .update(schema.collections)
        .set({
          featuredAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.collections.id, collectionId));
    } else {
      await db
        .update(schema.collections)
        .set({
          featuredAt: null,
          updatedAt: new Date(),
        })
        .where(eq(schema.collections.id, collectionId));
    }

    revalidatePath("/admin/content");
    revalidatePath("/collections");
    revalidatePath(`/collections/${collectionId}`);

    return { success: true, data: { featured } };
  } catch (err) {
    console.error("adminToggleCollectionFeatured error:", err);
    return {
      success: false,
      error: "Failed to update collection featured status.",
    };
  }
}
