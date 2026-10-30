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

export type FeedTab = "following" | "discover";
export type FeedPostTypeFilter = "all" | "text_post" | "review" | "collection";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pure decision: resolves the default or effective feed tab server-side.
 * - Guests always fall back to 'discover'.
 * - If following tab is disabled via app setting, always fall back to 'discover'.
 * - If user explicitly requested a tab in URL (?feed=following|discover), honor it if allowed.
 * - If unspecified: 'following' if user has at least one accepted follow, otherwise 'discover'.
 */
export function resolveFeedTab(params: {
  requestedTab?: string | null;
  isAuthenticated: boolean;
  hasAcceptedFollows?: boolean;
  followingTabEnabled?: boolean;
}): FeedTab {
  const isEnabled = params.followingTabEnabled !== false;
  if (!params.isAuthenticated || !isEnabled) {
    return "discover";
  }

  const normalized = params.requestedTab?.toLowerCase();
  if (normalized === "following") {
    return "following";
  }
  if (normalized === "discover") {
    return "discover";
  }

  return params.hasAcceptedFollows ? "following" : "discover";
}

export interface DecodedFeedCursor {
  tab: FeedTab;
  date: Date;
  id: string;
}

/**
 * Encodes keyset cursor for feed: tab|isoDate|uuid
 */
export function encodeFeedCursor(tab: FeedTab, date: Date, id: string): string {
  return Buffer.from(`${tab}|${date.toISOString()}|${id}`).toString("base64");
}

/**
 * Strictly parses and validates feed cursor.
 * - tab must be 'following' or 'discover'
 * - date must be a valid ISO string
 * - id must be a valid UUID
 * - if expectedTab is provided, cross-tab cursor returns null
 */
export function decodeFeedCursor(
  cursor: string | null | undefined,
  expectedTab?: FeedTab
): DecodedFeedCursor | null {
  if (!cursor || typeof cursor !== "string") return null;

  try {
    const raw = Buffer.from(cursor, "base64").toString("utf-8");
    const parts = raw.split("|");
    if (parts.length !== 3) return null;

    const [tabStr, isoStr, id] = parts;
    if (tabStr !== "following" && tabStr !== "discover") return null;
    if (expectedTab && tabStr !== expectedTab) return null;

    if (!UUID_REGEX.test(id)) return null;

    const date = new Date(isoStr);
    if (isNaN(date.getTime())) return null;

    // ISO string validation check
    if (date.toISOString() !== isoStr) return null;

    return {
      tab: tabStr as FeedTab,
      date,
      id,
    };
  } catch {
    return null;
  }
}

/**
 * Pure rule: caps new posts count at 99.
 */
export function capNewPostsCount(count: number): number {
  if (typeof count !== "number" || isNaN(count) || count <= 0) return 0;
  return Math.min(Math.floor(count), 99);
}

/**
 * Pure rule: determines whether the "You're all caught up" marker should be shown.
 * Only shown on the 'following' tab when there are no more pages, at least 1 post is shown,
 * and user is not a locked guest.
 */
export function shouldShowCaughtUpMarker(params: {
  feedTab: FeedTab;
  hasMore: boolean;
  postCount: number;
  isGuest?: boolean;
}): boolean {
  if (params.isGuest) return false;
  if (params.feedTab !== "following") return false;
  return !params.hasMore && params.postCount > 0;
}
