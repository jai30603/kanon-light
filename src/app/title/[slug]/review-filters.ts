import type { Review } from "@/lib/types";
import type { VerdictLevel } from "@/lib/verdict-config";

export type ReviewSort = "top" | "newest";

export interface ReviewFilters {
  sort: ReviewSort;
  /** Only reviews with this verdict; null for all. */
  verdict: VerdictLevel | null;
  hideSpoilers: boolean;
  /** Always kept (the viewer's own review, or a deep-linked one). */
  keepId?: string | null;
}

/** Sorts and filters the loaded reviews; never mutates the input. */
export function applyReviewFilters<T extends Review>(
  reviews: T[],
  f: ReviewFilters
): T[] {
  const kept = reviews.filter(
    (r) =>
      r.id === f.keepId ||
      ((f.verdict === null || r.verdict === f.verdict) &&
        !(f.hideSpoilers && r.isSpoiler))
  );
  const time = (r: T) => (r.createdAtIso ? Date.parse(r.createdAtIso) : 0);
  return [...kept].sort((a, b) =>
    f.sort === "newest"
      ? time(b) - time(a) || b.likes - a.likes
      : b.likes - a.likes || time(b) - time(a)
  );
}

/** Verdict levels that at least one loaded review uses, best first. */
export function verdictsInReviews(reviews: Review[]): VerdictLevel[] {
  const used = new Set(reviews.map((r) => r.verdict));
  return ([6, 5, 4, 3, 2, 1] as VerdictLevel[]).filter((v) => used.has(v));
}
