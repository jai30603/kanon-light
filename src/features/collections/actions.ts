"use server";

import {
  awardAuraForLike,
  awardCollectionIfQualifies,
} from "@/features/economy/hooks";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createCollectionSchema,
  updateCollectionSchema,
  deleteCollectionSchema,
  addTitleToCollectionSchema,
  removeTitleFromCollectionSchema,
  reorderCollectionItemsSchema,
  shareCollectionSchema,
  toggleDirectoryUnlistedSchema,
  loadCollectionsDirectorySchema,
} from "@/lib/validation/social";
import {
  getCollectionsDirectory,
  type GetCollectionsDirectoryResult,
} from "./queries";
import { toggleCollectionLikeSchema } from "./schemas";
import { isAdmin } from "@/features/admin/auth";
import { requireActiveUser } from "@/lib/auth/active-user";
import { eq, and, or, max, gt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logger } from "@/lib/logger";
import { assertWritableTitle } from "@/features/catalog/queries";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

/**
 * Create a new collection
 */
export async function createCollectionAction(
  input: unknown
): Promise<ActionResponse<{ collectionId: string }>> {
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

    const parseResult = createCollectionSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error:
          parseResult.error.issues[0]?.message || "Invalid collection data",
      };
    }

    const { name, description, isPublic, coverTitleId } = parseResult.data;

    if (coverTitleId) {
      const writable = await assertWritableTitle(coverTitleId);
      if (!writable.ok) {
        return { success: false, error: writable.error };
      }
    }

    // Rate limiting: 20 collection creations / hour
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:collections:create`,
      maxAttempts: 20,
      windowMs: 60 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error:
          "Rate limit exceeded. Please wait a moment before creating another collection.",
      };
    }

    const [inserted] = await db
      .insert(schema.collections)
      .values({
        userId: session.user.id,
        name,
        description: description || null,
        isPublic,
        coverTitleId: coverTitleId || null,
      })
      .returning({ id: schema.collections.id });

    revalidatePath(`/u/${session.profile.username}`);

    return {
      success: true,
      data: { collectionId: inserted.id },
    };
  } catch (err) {
    logger.error("createCollectionAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while creating collection.",
    };
  }
}

/**
 * Update an existing collection
 */
export async function updateCollectionAction(
  input: unknown
): Promise<ActionResponse<{ updated: boolean }>> {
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

    const parseResult = updateCollectionSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error:
          parseResult.error.issues[0]?.message || "Invalid collection data",
      };
    }

    const { collectionId, name, description, isPublic, coverTitleId } =
      parseResult.data;

    if (coverTitleId) {
      const writable = await assertWritableTitle(coverTitleId);
      if (!writable.ok) {
        return { success: false, error: writable.error };
      }
    }

    const existing = await db
      .select({ id: schema.collections.id, userId: schema.collections.userId })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!existing[0] || existing[0].userId !== session.user.id) {
      return {
        success: false,
        error: "Collection not found or unauthorized.",
      };
    }

    await db
      .update(schema.collections)
      .set({
        name,
        description: description || null,
        isPublic,
        coverTitleId: coverTitleId || null,
        updatedAt: new Date(),
      })
      .where(eq(schema.collections.id, collectionId));

    if (isPublic) {
      await awardCollectionIfQualifies(session.user.id, collectionId);
    }

    revalidatePath(`/collections/${collectionId}`);
    revalidatePath(`/u/${session.profile.username}`);

    return {
      success: true,
      data: { updated: true },
    };
  } catch (err) {
    logger.error("updateCollectionAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while updating collection.",
    };
  }
}

/**
 * Delete a collection
 */
export async function deleteCollectionAction(
  input: unknown
): Promise<ActionResponse<{ deleted: boolean }>> {
  try {
    const guard = await requireActiveUser({
      allowlistedAction: "delete_collection",
    });
    if (!guard.ok) {
      return {
        success: false,
        error: guard.error,
        code: guard.code,
      };
    }
    const session = guard.user;

    const parseResult = deleteCollectionSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid request",
      };
    }

    const { collectionId } = parseResult.data;

    const callerIsAdmin = await isAdmin(session.user.id);

    const existing = await db
      .select({ id: schema.collections.id, userId: schema.collections.userId })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (
      !existing[0] ||
      (existing[0].userId !== session.user.id && !callerIsAdmin)
    ) {
      return {
        success: false,
        error: "Collection not found or unauthorized.",
      };
    }

    await db
      .delete(schema.collections)
      .where(eq(schema.collections.id, collectionId));

    revalidatePath(`/u/${session.profile.username}`);
    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: { deleted: true },
    };
  } catch (err) {
    logger.error("deleteCollectionAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while deleting collection.",
    };
  }
}

/**
 * Add a title to a collection
 */
export async function addTitleToCollectionAction(
  input: unknown
): Promise<ActionResponse<{ added: boolean }>> {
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

    const parseResult = addTitleToCollectionSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid request",
      };
    }

    const { collectionId, titleId } = parseResult.data;

    // Verify title exists and is writable (publishable)
    const writable = await assertWritableTitle(titleId);
    if (!writable.ok) {
      return { success: false, error: writable.error };
    }

    const col = await db
      .select({
        id: schema.collections.id,
        userId: schema.collections.userId,
        coverTitleId: schema.collections.coverTitleId,
      })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!col[0] || col[0].userId !== session.user.id) {
      return {
        success: false,
        error: "Collection not found or unauthorized.",
      };
    }

    // Check if already in collection
    const existingItem = await db
      .select({ id: schema.collectionItems.id })
      .from(schema.collectionItems)
      .where(
        and(
          eq(schema.collectionItems.collectionId, collectionId),
          eq(schema.collectionItems.titleId, titleId)
        )
      )
      .limit(1);

    if (existingItem.length > 0) {
      return {
        success: true,
        data: { added: true },
      };
    }

    // Determine position
    const maxPosResult = await db
      .select({ maxPos: max(schema.collectionItems.position) })
      .from(schema.collectionItems)
      .where(eq(schema.collectionItems.collectionId, collectionId));

    const nextPos = (maxPosResult[0]?.maxPos ?? -1) + 1;

    await db.insert(schema.collectionItems).values({
      collectionId,
      titleId,
      position: nextPos,
    });

    // If no cover title set, update it
    if (!col[0].coverTitleId) {
      await db
        .update(schema.collections)
        .set({ coverTitleId: titleId, updatedAt: new Date() })
        .where(eq(schema.collections.id, collectionId));
    }

    await awardCollectionIfQualifies(session.user.id, collectionId);

    revalidatePath(`/collections/${collectionId}`);
    revalidatePath(`/u/${session.profile.username}`);

    return {
      success: true,
      data: { added: true },
    };
  } catch (err) {
    logger.error("addTitleToCollectionAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while adding title.",
    };
  }
}

/**
 * Remove a title from a collection
 */
export async function removeTitleFromCollectionAction(
  input: unknown
): Promise<ActionResponse<{ removed: boolean }>> {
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

    const parseResult = removeTitleFromCollectionSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid request",
      };
    }

    const { collectionId, titleId } = parseResult.data;

    const col = await db
      .select({
        id: schema.collections.id,
        userId: schema.collections.userId,
        coverTitleId: schema.collections.coverTitleId,
      })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!col[0] || col[0].userId !== session.user.id) {
      return {
        success: false,
        error: "Collection not found or unauthorized.",
      };
    }

    await db
      .delete(schema.collectionItems)
      .where(
        and(
          eq(schema.collectionItems.collectionId, collectionId),
          eq(schema.collectionItems.titleId, titleId)
        )
      );

    // If removed title was the cover title, clear or pick next item
    if (col[0].coverTitleId === titleId) {
      const remaining = await db
        .select({ titleId: schema.collectionItems.titleId })
        .from(schema.collectionItems)
        .where(eq(schema.collectionItems.collectionId, collectionId))
        .orderBy(schema.collectionItems.position)
        .limit(1);

      await db
        .update(schema.collections)
        .set({
          coverTitleId: remaining[0]?.titleId || null,
          updatedAt: new Date(),
        })
        .where(eq(schema.collections.id, collectionId));
    }

    revalidatePath(`/collections/${collectionId}`);
    revalidatePath(`/u/${session.profile.username}`);

    return {
      success: true,
      data: { removed: true },
    };
  } catch (err) {
    logger.error("removeTitleFromCollectionAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while removing title.",
    };
  }
}

/**
 * Reorder items in a collection
 */
export async function reorderCollectionItemsAction(
  input: unknown
): Promise<ActionResponse<{ reordered: boolean }>> {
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

    const parseResult = reorderCollectionItemsSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid request",
      };
    }

    const { collectionId, titleIds } = parseResult.data;

    const col = await db
      .select({ id: schema.collections.id, userId: schema.collections.userId })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!col[0] || col[0].userId !== session.user.id) {
      return {
        success: false,
        error: "Collection not found or unauthorized.",
      };
    }

    // Update positions sequentially
    await Promise.all(
      titleIds.map((titleId, idx) =>
        db
          .update(schema.collectionItems)
          .set({ position: idx })
          .where(
            and(
              eq(schema.collectionItems.collectionId, collectionId),
              eq(schema.collectionItems.titleId, titleId)
            )
          )
      )
    );

    revalidatePath(`/collections/${collectionId}`);

    return {
      success: true,
      data: { reordered: true },
    };
  } catch (err) {
    logger.error("reorderCollectionItemsAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while reordering collection.",
    };
  }
}

/**
 * Share a public collection to the timeline feed
 */
export async function shareCollectionAction(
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

    const parseResult = shareCollectionSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid request",
      };
    }

    const { collectionId } = parseResult.data;

    const col = await db
      .select({
        id: schema.collections.id,
        userId: schema.collections.userId,
        isPublic: schema.collections.isPublic,
      })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!col[0] || col[0].userId !== session.user.id) {
      return {
        success: false,
        error: "Collection not found or unauthorized.",
      };
    }

    if (!col[0].isPublic) {
      return {
        success: false,
        error: "Private collections cannot be shared to the public feed.",
      };
    }

    // Anti-spam check: max 1 share-post per collection per rolling 24 hours
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentShares = await db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .where(
        and(
          eq(schema.posts.collectionId, collectionId),
          eq(schema.posts.postType, "collection_share"),
          gt(schema.posts.createdAt, oneDayAgo)
        )
      )
      .limit(1);

    if (recentShares.length > 0) {
      return {
        success: false,
        error:
          "This collection was already shared to the feed recently. You can share it again tomorrow.",
      };
    }

    // Insert timeline post
    const [inserted] = await db
      .insert(schema.posts)
      .values({
        userId: session.user.id,
        postType: "collection_share",
        collectionId,
      })
      .returning({ id: schema.posts.id });

    revalidatePath("/kanongram");
    revalidatePath("/feed");

    return {
      success: true,
      data: { postId: inserted.id },
    };
  } catch (err) {
    logger.error("shareCollectionAction error", err);
    return {
      success: false,
      error: "An unexpected error occurred while sharing collection.",
    };
  }
}

/**
 * Owner control: toggle unlisted status from directory.
 * Collection remains accessible via direct link and profile.
 */
export async function toggleCollectionDirectoryUnlistedAction(
  input: unknown
): Promise<ActionResponse<{ unlisted: boolean }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }
    const session = guard.user;

    const parseResult = toggleDirectoryUnlistedSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input.",
      };
    }

    const { collectionId, unlisted } = parseResult.data;

    // Verify ownership
    const [existing] = await db
      .select({ userId: schema.collections.userId })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!existing) {
      return { success: false, error: "Collection not found." };
    }

    if (existing.userId !== session.user.id) {
      return {
        success: false,
        error: "Forbidden: You are not the owner of this collection.",
      };
    }

    await db
      .update(schema.collections)
      .set({
        directoryUnlisted: unlisted,
        updatedAt: new Date(),
      })
      .where(eq(schema.collections.id, collectionId));

    revalidatePath(`/collections/${collectionId}`);
    revalidatePath("/collections");

    return { success: true, data: { unlisted } };
  } catch (err) {
    logger.error("toggleCollectionDirectoryUnlistedAction error", err);
    return {
      success: false,
      error: "Failed to update directory listing status.",
    };
  }
}

/**
 * Server action to load directory collections with viewer session resolved.
 */
export async function loadCollectionsDirectoryAction(
  input: unknown
): Promise<ActionResponse<GetCollectionsDirectoryResult>> {
  try {
    const session = await getCurrentUser();
    const parseResult = loadCollectionsDirectorySchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error:
          parseResult.error.issues[0]?.message || "Invalid query parameters.",
      };
    }

    const res = await getCollectionsDirectory({
      ...parseResult.data,
      viewerId: session?.user.id || null,
    });

    return { success: true, data: res };
  } catch (err) {
    logger.error("loadCollectionsDirectoryAction error", err);
    return {
      success: false,
      error: "Failed to load directory collections.",
    };
  }
}

/**
 * Server action to toggle a like on a collection.
 * Enforces authentication, suspension check, and visibility.
 * Dispatches collection_like notification to the owner if not self and not blocked.
 */
export async function toggleCollectionLikeAction(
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

    const parseResult = toggleCollectionLikeSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid collection ID.",
      };
    }

    const { collectionId } = parseResult.data;

    // Check collection exists and is visible
    const [collection] = await db
      .select({
        id: schema.collections.id,
        userId: schema.collections.userId,
        isPublic: schema.collections.isPublic,
        likeCount: schema.collections.likeCount,
      })
      .from(schema.collections)
      .where(eq(schema.collections.id, collectionId))
      .limit(1);

    if (!collection) {
      return { success: false, error: "Collection not found." };
    }

    if (!collection.isPublic && collection.userId !== session.user.id) {
      const callerIsAdmin = await isAdmin(session.user.id);
      if (!callerIsAdmin) {
        return { success: false, error: "Forbidden: Collection is private." };
      }
    }

    // Execute toggle and count update in a single database transaction
    const txResult = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: schema.collectionLikes.id })
        .from(schema.collectionLikes)
        .where(
          and(
            eq(schema.collectionLikes.collectionId, collectionId),
            eq(schema.collectionLikes.userId, session.user.id)
          )
        )
        .limit(1);

      let liked: boolean;
      let didChange = false;
      if (existing) {
        // Atomic unlike: delete like row (collection_like_count_trigger maintains like_count)
        const deleted = await tx
          .delete(schema.collectionLikes)
          .where(eq(schema.collectionLikes.id, existing.id))
          .returning({ id: schema.collectionLikes.id });

        liked = false;
        didChange = deleted.length > 0;
      } else {
        // Atomic like: insert like row (collection_like_count_trigger maintains like_count)
        const [inserted] = await tx
          .insert(schema.collectionLikes)
          .values({
            collectionId,
            userId: session.user.id,
          })
          .onConflictDoNothing()
          .returning({ id: schema.collectionLikes.id });

        liked = true;
        didChange = Boolean(inserted);
      }

      // Query refreshed likeCount (maintained by trigger)
      const [refreshedCollection] = await tx
        .select({ likeCount: schema.collections.likeCount })
        .from(schema.collections)
        .where(eq(schema.collections.id, collectionId))
        .limit(1);

      return {
        liked,
        likeCount: refreshedCollection?.likeCount ?? 0,
        shouldNotify: Boolean(
          liked && didChange && collection.userId !== session.user.id
        ),
      };
    });

    if (txResult.shouldNotify) {
      await awardAuraForLike(collection.userId, session.user.id);
    }

    // Notify collection owner if not self and not blocked (outside tx so notif errors don't roll back like)
    if (txResult.shouldNotify) {
      try {
        const [isBlocked] = await db
          .select({ id: schema.blocks.id })
          .from(schema.blocks)
          .where(
            or(
              and(
                eq(schema.blocks.blockerId, session.user.id),
                eq(schema.blocks.blockedId, collection.userId)
              ),
              and(
                eq(schema.blocks.blockerId, collection.userId),
                eq(schema.blocks.blockedId, session.user.id)
              )
            )
          )
          .limit(1);

        if (!isBlocked) {
          await db
            .insert(schema.notifications)
            .values({
              recipientId: collection.userId,
              actorId: session.user.id,
              type: "collection_like",
              collectionId: collection.id,
            })
            .onConflictDoNothing();
        }
      } catch (notifErr) {
        logger.error(
          "Failed to dispatch collection_like notification",
          notifErr
        );
      }
    }

    revalidatePath(`/collections/${collectionId}`);
    revalidatePath("/collections");

    return {
      success: true,
      data: { liked: txResult.liked, likeCount: txResult.likeCount },
    };
  } catch (err) {
    logger.error("toggleCollectionLikeAction error", err);
    return { success: false, error: "Failed to update like status." };
  }
}
