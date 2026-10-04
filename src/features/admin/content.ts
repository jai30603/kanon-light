"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "./auth";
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
