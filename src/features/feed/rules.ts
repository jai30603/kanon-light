/**
 * Pure domain rules for social feed activities.
 */

export interface ResolvePostLikeNotificationParams {
  actorId: string;
  postAuthorId: string;
}

export interface PostLikeNotificationResolution {
  shouldNotify: boolean;
  recipientId: string | null;
}

/**
 * Resolves notification eligibility for post likes:
 * - Cannot notify self when liking own post.
 * - Notifies post author otherwise.
 */
export function resolvePostLikeNotification(
  params: ResolvePostLikeNotificationParams
): PostLikeNotificationResolution {
  if (params.actorId === params.postAuthorId) {
    return { shouldNotify: false, recipientId: null };
  }

  return {
    shouldNotify: true,
    recipientId: params.postAuthorId,
  };
}
