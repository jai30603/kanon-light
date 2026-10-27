/**
 * Pure UI helper functions for comments.
 * Zero JSX / rendering dependencies; fully testable in unit tests.
 */

/**
 * Format timestamp into human-readable relative duration.
 */
export function formatCommentRelativeTime(
  date: Date | string | number
): string {
  const timestamp = typeof date === "number" ? date : new Date(date).getTime();
  const diffMs = Date.now() - timestamp;

  if (isNaN(diffMs) || diffMs < 0) {
    return "just now";
  }

  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 45) {
    return "just now";
  }
  if (diffMins < 60) {
    return `${diffMins}m ago`;
  }
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  if (diffDays < 30) {
    return `${diffDays}d ago`;
  }

  const d = new Date(timestamp);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export interface CommentRemainingResult {
  remaining: number;
  isOverLimit: boolean;
  canSubmit: boolean;
}

/**
 * Calculates remaining characters and submission eligibility for comment text.
 */
export function computeCommentRemaining(
  trimmedLength: number,
  max = 500
): CommentRemainingResult {
  const remaining = max - trimmedLength;
  const isOverLimit = remaining < 0;
  const canSubmit = trimmedLength > 0 && !isOverLimit;

  return {
    remaining,
    isOverLimit,
    canSubmit,
  };
}

export type CommentSectionComposerState =
  | "active"
  | "login_required"
  | "suspended"
  | "global_paused"
  | "admin_locked"
  | "owner_disabled";

export interface ResolveCommentSectionStateParams {
  isLoggedIn: boolean;
  isSuspended: boolean;
  globalEnabled: boolean;
  adminLocked: boolean;
  ownerDisabled: boolean;
}

/**
 * Determines the composer view state based on user session and moderation flags.
 */
export function resolveCommentSectionState(
  params: ResolveCommentSectionStateParams
): CommentSectionComposerState {
  if (!params.globalEnabled) {
    return "global_paused";
  }
  if (params.adminLocked) {
    return "admin_locked";
  }
  if (params.ownerDisabled) {
    return "owner_disabled";
  }
  if (!params.isLoggedIn) {
    return "login_required";
  }
  if (params.isSuspended) {
    return "suspended";
  }
  return "active";
}
