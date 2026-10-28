/**
 * Pure business rules and formatting for Social Proof ("Liked by people you follow").
 */

export interface RawSocialProofCandidate {
  userId: string;
  username: string;
  displayName?: string | null;
  avatarColor?: string | null;
  isPrivate: boolean;
  isSuspended: boolean;
  shareLikesWithFollowers: boolean;
  likedAt: Date;
  isFollowedByViewer: boolean; // follow status is accepted
  isBlockedByViewer: boolean;
  isViewerBlockedByLiker: boolean;
}

export interface SocialProofDisplay {
  likers: Array<{
    userId: string;
    username: string;
    displayName?: string | null;
    avatarColor?: string | null;
  }>;
  totalCount: number;
  displayText: string;
}

/**
 * Pure function to format display text for social proof.
 * e.g.
 * - 0 likers: ""
 * - 1 liker: "Liked by @alice"
 * - 2 likers: "Liked by @alice and @bob"
 * - 3 likers: "Liked by @alice, @bob and @carol"
 * - 4 likers: "Liked by @alice, @bob and 2 others you follow"
 * - 5 likers: "Liked by @alice, @bob and 3 others you follow"
 */
export function formatSocialProofText(
  likerUsernames: string[],
  totalCount: number,
  verb = "Liked"
): string {
  if (totalCount <= 0 || likerUsernames.length === 0) {
    return "";
  }

  if (totalCount === 1) {
    return `${verb} by @${likerUsernames[0]}`;
  }

  if (totalCount === 2) {
    return `${verb} by @${likerUsernames[0]} and @${likerUsernames[1]}`;
  }

  if (totalCount === 3) {
    return `${verb} by @${likerUsernames[0]}, @${likerUsernames[1]} and @${likerUsernames[2]}`;
  }

  const remainder = totalCount - 2;
  const otherWord = remainder === 1 ? "other" : "others";
  return `${verb} by @${likerUsernames[0]}, @${likerUsernames[1]} and ${remainder} ${otherWord} you follow`;
}

/**
 * Pure rule function to filter, rank, and format social proof likers according to business invariants:
 * - Only accepted follows by the viewer
 * - Exclude blocked in either direction
 * - Exclude suspended
 * - Exclude users whose shareLikesWithFollowers is false
 * - Exclude the viewer
 * - Stable ordering (most recently liked first, tiebreaker by userId)
 * - Cap avatars at 3
 */
export function filterAndRankSocialProofLikers(params: {
  candidates: RawSocialProofCandidate[];
  viewerId: string | null;
  verb?: string;
}): SocialProofDisplay {
  const { candidates, viewerId, verb = "Liked" } = params;

  if (!viewerId || !candidates || candidates.length === 0) {
    return { likers: [], totalCount: 0, displayText: "" };
  }

  // Filter valid likers
  const valid = candidates.filter((c) => {
    // 1. Exclude the viewer itself
    if (c.userId === viewerId) return false;
    // 2. Only accepted follows by the viewer
    if (!c.isFollowedByViewer) return false;
    // 3. Exclude blocked in either direction
    if (c.isBlockedByViewer || c.isViewerBlockedByLiker) return false;
    // 4. Exclude suspended users
    if (c.isSuspended) return false;
    // 5. Exclude users who disabled sharing likes with followers
    if (!c.shareLikesWithFollowers) return false;

    return true;
  });

  // Stable ordering: most recently liked first, then deterministic tiebreaker on userId
  valid.sort((a, b) => {
    const timeDiff = b.likedAt.getTime() - a.likedAt.getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.userId.localeCompare(b.userId);
  });

  const totalCount = valid.length;
  if (totalCount === 0) {
    return { likers: [], totalCount: 0, displayText: "" };
  }

  // Cap avatars at 3
  const topLikers = valid.slice(0, 3).map((u) => ({
    userId: u.userId,
    username: u.username,
    displayName: u.displayName || null,
    avatarColor: u.avatarColor || "text-primary",
  }));

  // Format display text (using usernames)
  const usernames = topLikers.map((u) => u.username);
  const displayText = formatSocialProofText(usernames, totalCount, verb);

  return {
    likers: topLikers,
    totalCount,
    displayText,
  };
}
