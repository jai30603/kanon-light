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

export const DEFAULT_GUEST_FEED_PREVIEW_COUNT = 4;
export const MIN_GUEST_FEED_PREVIEW_COUNT = 0;
export const MAX_GUEST_FEED_PREVIEW_COUNT = 20;

/**
 * Pure helper to parse and clamp guest feed preview count between 0 and 20.
 * Default is 4 if missing, unparseable, or invalid.
 */
export function parseGuestFeedPreviewCount(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.min(
      Math.max(Math.floor(raw), MIN_GUEST_FEED_PREVIEW_COUNT),
      MAX_GUEST_FEED_PREVIEW_COUNT
    );
  }
  if (typeof raw === "object" && raw !== null && "count" in raw) {
    const count = (raw as { count: unknown }).count;
    if (typeof count === "number" && Number.isFinite(count)) {
      return Math.min(
        Math.max(Math.floor(count), MIN_GUEST_FEED_PREVIEW_COUNT),
        MAX_GUEST_FEED_PREVIEW_COUNT
      );
    }
  }
  return DEFAULT_GUEST_FEED_PREVIEW_COUNT;
}

/**
 * Pure decision: should the guest feed lock panel be displayed?
 * Shown only for guests, and only when more posts exist than the guest preview limit.
 */
export function shouldShowGuestFeedLock(params: {
  isGuest: boolean;
  hasMorePostsThanLimit: boolean;
}): boolean {
  return params.isGuest && params.hasMorePostsThanLimit;
}
