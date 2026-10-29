/**
 * Pure rules and evaluation logic for user profile access and discovery.
 */

export interface CanViewFullSuspendedProfileParams {
  isTargetSuspended: boolean;
  viewerRole?: string | null;
  viewerId?: string | null;
  targetId?: string | null;
}

/**
 * Pure decision function: determines if the full profile of a target user should be shown.
 * - Non-suspended target: full profile visible (standard privacy and blocking checks apply).
 * - Suspended target:
 *   - Only admins (viewerRole === "admin") may view the full profile (showing the Suspended badge).
 *   - Non-admin viewers (regular users, anonymous guests, and suspended users viewing their public page)
 *     receive the minimal suspended account card with zero bio, stats, reviews, posts, or counts.
 */
export function canViewFullSuspendedProfile(
  params: CanViewFullSuspendedProfileParams
): boolean {
  if (!params.isTargetSuspended) {
    return true;
  }
  return params.viewerRole === "admin";
}

export interface IsUserSearchableParams {
  isSuspended: boolean;
  isAdminViewer?: boolean;
}

/**
 * Pure filter condition for user discovery and search.
 * Suspended users are hidden from all non-admin discovery surfaces.
 */
export function isUserSearchable(params: IsUserSearchableParams): boolean {
  if (params.isAdminViewer) {
    return true;
  }
  return !params.isSuspended;
}

/**
 * Pure rule: user discovery and search is gated to authenticated members only.
 * Logged-out guests receive empty results.
 */
export function canPerformUserSearch(viewerId?: string | null): boolean {
  return typeof viewerId === "string" && viewerId.trim().length > 0;
}
