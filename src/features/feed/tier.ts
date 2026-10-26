/**
 * Pure helper for evaluating feed ranking tier.
 *
 * Feed ranking rules:
 * - Tier 1: Viewer's own posts OR posts by followed accounts (accepted status)
 * - Tier 0: All other visible public posts
 * If viewer is logged out (viewerId is null/undefined), all posts evaluate to Tier 0.
 */
export function computePostFeedTier({
  postAuthorId,
  viewerId,
  isFollowed,
}: {
  postAuthorId: string;
  viewerId?: string | null;
  isFollowed: boolean;
}): number {
  if (!viewerId) return 0;
  if (postAuthorId === viewerId) return 1;
  return isFollowed ? 1 : 0;
}
