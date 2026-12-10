/** Spoiler shield rule. Pure module. */

export interface ShieldableReview {
  id: string;
  isSpoiler: boolean;
  userId?: string;
}

/**
 * Hides spoiler reviews by other people while the viewer's shield is on
 * and they haven't finished the title. A review the viewer opened through
 * a direct link (`keepId`) stays.
 */
export function applySpoilerShield<T extends ShieldableReview>(
  reviews: T[],
  o: {
    shieldOn: boolean;
    viewerId: string | null;
    viewerStatus: string | null;
    keepId?: string | null;
  }
): { visible: T[]; hiddenCount: number } {
  if (!o.shieldOn || !o.viewerId || o.viewerStatus === "completed") {
    return { visible: reviews, hiddenCount: 0 };
  }
  const visible: T[] = [];
  let hiddenCount = 0;
  for (const r of reviews) {
    const hide = r.isSpoiler && r.userId !== o.viewerId && r.id !== o.keepId;
    if (hide) hiddenCount++;
    else visible.push(r);
  }
  return { visible, hiddenCount };
}
