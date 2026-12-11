import { describe, expect, it } from "vitest";
import type { Review } from "@/lib/types";
import { applyReviewFilters, verdictsInReviews } from "./review-filters";

function review(id: string, o: Partial<Review>): Review {
  return {
    id,
    titleSlug: "t",
    titleName: "T",
    titleType: "anime",
    username: id,
    displayName: id,
    userInitials: "XX",
    userColor: "",
    verdict: 4,
    content: "",
    isSpoiler: false,
    createdAt: "",
    likes: 0,
    replies: 0,
    ...o,
  };
}

const list = [
  review("old-liked", {
    likes: 9,
    createdAtIso: "2026-01-01T00:00:00Z",
    verdict: 6,
  }),
  review("new", { likes: 1, createdAtIso: "2026-06-01T00:00:00Z", verdict: 2 }),
  review("spoiler", {
    likes: 5,
    createdAtIso: "2026-03-01T00:00:00Z",
    isSpoiler: true,
    verdict: 6,
  }),
];

describe("applyReviewFilters", () => {
  it("sorts by likes for Top and by time for Newest", () => {
    const base = { verdict: null, hideSpoilers: false } as const;
    expect(
      applyReviewFilters(list, { ...base, sort: "top" }).map((r) => r.id)
    ).toEqual(["old-liked", "spoiler", "new"]);
    expect(
      applyReviewFilters(list, { ...base, sort: "newest" }).map((r) => r.id)
    ).toEqual(["new", "spoiler", "old-liked"]);
  });

  it("filters by verdict and hides spoilers, but keeps the pinned review", () => {
    expect(
      applyReviewFilters(list, {
        sort: "top",
        verdict: 6,
        hideSpoilers: true,
      }).map((r) => r.id)
    ).toEqual(["old-liked"]);
    expect(
      applyReviewFilters(list, {
        sort: "top",
        verdict: 6,
        hideSpoilers: true,
        keepId: "new",
      }).map((r) => r.id)
    ).toEqual(["old-liked", "new"]);
    expect(list.map((r) => r.id)).toEqual(["old-liked", "new", "spoiler"]);
  });
});

describe("verdictsInReviews", () => {
  it("lists the verdicts in use, best first", () => {
    expect(verdictsInReviews(list)).toEqual([6, 2]);
  });
});
