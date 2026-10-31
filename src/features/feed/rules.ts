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

export const DEFAULT_FEED_UNSEEN_WINDOW_DAYS = 3;
export const MIN_FEED_UNSEEN_WINDOW_DAYS = 1;
export const MAX_FEED_UNSEEN_WINDOW_DAYS = 30;

/**
 * Parses and clamps feed unseen window days between 1 and 30.
 */
export function parseFeedUnseenWindowDays(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.min(
      Math.max(Math.floor(raw), MIN_FEED_UNSEEN_WINDOW_DAYS),
      MAX_FEED_UNSEEN_WINDOW_DAYS
    );
  }
  if (typeof raw === "object" && raw !== null && "days" in raw) {
    const days = (raw as { days: unknown }).days;
    if (typeof days === "number" && Number.isFinite(days)) {
      return Math.min(
        Math.max(Math.floor(days), MIN_FEED_UNSEEN_WINDOW_DAYS),
        MAX_FEED_UNSEEN_WINDOW_DAYS
      );
    }
  }
  return DEFAULT_FEED_UNSEEN_WINDOW_DAYS;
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

export type FeedPhase = 0 | 1;
export type FeedPostTypeFilter = "all" | "text_post" | "review" | "collection";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Computes feed cutoff:
 * cutoff = GREATEST(profiles.feed_seen_at, now() - feed_unseen_window_days)
 * (feed_seen_at NULL = window only).
 * Capped at now().
 */
export function computeFeedCutoff(params: {
  feedSeenAt?: Date | null;
  windowDays?: number;
  now?: Date;
}): Date {
  const currentNow = params.now || new Date();
  const windowDays = parseFeedUnseenWindowDays(params.windowDays);
  const windowStart = new Date(
    currentNow.getTime() - windowDays * 24 * 60 * 60 * 1000
  );

  if (
    params.feedSeenAt instanceof Date &&
    !isNaN(params.feedSeenAt.getTime())
  ) {
    const seen =
      params.feedSeenAt.getTime() > currentNow.getTime()
        ? currentNow
        : params.feedSeenAt;
    return seen.getTime() > windowStart.getTime() ? seen : windowStart;
  }

  return windowStart;
}

/**
 * Computes ratcheted feed_seen_at:
 * Ratchets forward only: GREATEST(feed_seen_at, newPostCreatedAt), capped at now().
 */
export function computeRatchetedFeedSeenAt(
  currentSeenAt: Date | null | undefined,
  newPostCreatedAt: Date,
  now?: Date
): Date {
  const currentNow = now || new Date();
  const targetTime =
    newPostCreatedAt.getTime() > currentNow.getTime()
      ? currentNow.getTime()
      : newPostCreatedAt.getTime();

  if (currentSeenAt instanceof Date && !isNaN(currentSeenAt.getTime())) {
    const prevTime = currentSeenAt.getTime();
    const ratcheted = Math.max(prevTime, targetTime);
    return new Date(Math.min(ratcheted, currentNow.getTime()));
  }

  return new Date(targetTime);
}

export interface DecodedFeedCursor {
  phase: FeedPhase;
  date: Date;
  id: string;
  cutoff: Date;
  isTop?: boolean;
}

/**
 * Encodes keyset cursor for feed: phase|isoDateOrTop|uuid|cutoffISO
 */
export function encodeFeedCursor(
  phase: FeedPhase,
  date: Date | "top",
  id: string,
  cutoff: Date
): string {
  const dateStr = date === "top" ? "top" : date.toISOString();
  return Buffer.from(
    `${phase}|${dateStr}|${id}|${cutoff.toISOString()}`
  ).toString("base64");
}

/**
 * Strictly parses and validates feed cursor:
 * - format: phase|createdAtISOOrTop|uuid|cutoffISO
 * - phase must be 0 or 1
 * - createdAt must be "top" (valid only for phase 0) or valid ISO string
 * - id must be valid UUID
 * - cutoff must be valid ISO string
 * - cutoff not in future (> 60s)
 * - cutoff not older than 90 days
 */
export function decodeFeedCursor(
  cursor: string | null | undefined
): DecodedFeedCursor | null {
  if (!cursor || typeof cursor !== "string") return null;

  try {
    const raw = Buffer.from(cursor, "base64").toString("utf-8");
    const parts = raw.split("|");
    if (parts.length !== 4) return null;

    const [phaseStr, isoStr, id, cutoffStr] = parts;
    if (phaseStr !== "0" && phaseStr !== "1") return null;
    const phase = (phaseStr === "1" ? 1 : 0) as FeedPhase;

    if (!UUID_REGEX.test(id)) return null;

    let date: Date;
    let isTop = false;

    if (isoStr === "top") {
      // "top" marker is strictly reserved for Phase 0
      if (phase !== 0) return null;
      isTop = true;
      date = new Date(0);
    } else {
      date = new Date(isoStr);
      if (isNaN(date.getTime()) || date.toISOString() !== isoStr) return null;
    }

    const cutoff = new Date(cutoffStr);
    if (isNaN(cutoff.getTime()) || cutoff.toISOString() !== cutoffStr)
      return null;

    const nowTime = Date.now();
    // Cutoff cannot be in the future (+60s tolerance for clock skew)
    if (cutoff.getTime() > nowTime + 60_000) return null;
    // Cutoff cannot be older than 90 days
    if (cutoff.getTime() < nowTime - 90 * 24 * 60 * 60 * 1000) return null;

    return {
      phase,
      date,
      id,
      cutoff,
      ...(isTop ? { isTop: true } : {}),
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
 * Pure rule: determines whether the "You're all caught up" divider should be shown.
 * Shown only when viewer follows at least one person (or has own unseen posts),
 * not for guests.
 */
export function shouldShowFeedDivider(params: {
  isGuest: boolean;
  hasAcceptedFollowsOrOwnPosts: boolean;
}): boolean {
  if (params.isGuest) return false;
  return params.hasAcceptedFollowsOrOwnPosts;
}
