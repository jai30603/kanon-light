"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "./auth";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isCollectionListable } from "@/features/collections/rules";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getAppSetting } from "./settings";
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
      .select({
        id: schema.collections.id,
        userId: schema.collections.userId,
        isPublic: schema.collections.isPublic,
        directoryUnlisted: schema.collections.directoryUnlisted,
        adminHiddenFromDirectory: schema.collections.adminHiddenFromDirectory,
        isCreatorPrivate: schema.profiles.isPrivate,
        isCreatorSuspended: schema.profiles.isSuspended,
      })
      .from(schema.collections)
      .innerJoin(
        schema.profiles,
        eq(schema.collections.userId, schema.profiles.id)
      )
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!existing) {
      return { success: false, error: "Collection not found." };
    }

    if (featured) {
      // 1. Validate listability using production rule
      const settingRes = await getAppSetting<{ enabled: boolean }>(
        "collections_directory_enabled",
        { enabled: true }
      );

      const showDevUnpublished = isDevUnpublishedMode();
      const publishCheckSql = showDevUnpublished
        ? sql`true`
        : eq(schema.titles.isPublishable, true);

      const [visibleTitlesRes] = await db
        .select({
          total: sql<number>`count(*)::int`,
        })
        .from(schema.collectionItems)
        .innerJoin(
          schema.titles,
          eq(schema.collectionItems.titleId, schema.titles.id)
        )
        .where(
          and(
            eq(schema.collectionItems.collectionId, collectionId),
            publishCheckSql
          )
        );

      const visibleTitleCount = visibleTitlesRes?.total ?? 0;

      const listable = isCollectionListable({
        isPublic: existing.isPublic,
        isCreatorPrivate: existing.isCreatorPrivate,
        isCreatorSuspended: existing.isCreatorSuspended,
        isAdminHidden: existing.adminHiddenFromDirectory,
        isDirectoryUnlisted: existing.directoryUnlisted,
        isBlocked: false,
        visibleTitleCount,
        isGlobalDirectoryEnabled: settingRes.value.enabled,
      });

      if (!listable) {
        return {
          success: false,
          error:
            "Cannot feature collection: collection must be public, not unlisted or admin-hidden, creator public and active, and contain at least one publishable title.",
        };
      }

      // 2. Atomic update enforcing max 6 featured collections in a single query
      const updateResult = (await db.execute(sql`
        UPDATE ${schema.collections}
        SET
          ${schema.collections.featuredAt} = now(),
          ${schema.collections.updatedAt} = now()
        WHERE ${schema.collections.id} = ${collectionId}::uuid
          AND (
            ${schema.collections.featuredAt} IS NOT NULL
            OR (SELECT count(*) FROM ${schema.collections} WHERE ${schema.collections.featuredAt} IS NOT NULL) < 6
          )
        RETURNING ${schema.collections.id}
      `)) as unknown as Array<{ id: string }>;

      if (!updateResult || updateResult.length === 0) {
        return {
          success: false,
          error:
            "Maximum of 6 featured collections reached. Please unfeature an existing collection first.",
        };
      }
    } else {
      await db.execute(sql`
        UPDATE ${schema.collections}
        SET
          ${schema.collections.featuredAt} = NULL,
          ${schema.collections.updatedAt} = now()
        WHERE ${schema.collections.id} = ${collectionId}::uuid
      `);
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
