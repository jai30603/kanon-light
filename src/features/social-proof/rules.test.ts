import { describe, it, expect } from "vitest";
import {
  formatSocialProofText,
  filterAndRankSocialProofLikers,
  type RawSocialProofCandidate,
} from "./rules";

describe("Social Proof Rules & Formatting", () => {
  describe("formatSocialProofText", () => {
    it("returns empty string when totalCount is 0 or names array is empty", () => {
      expect(formatSocialProofText([], 0)).toBe("");
      expect(formatSocialProofText(["alice"], 0)).toBe("");
      expect(formatSocialProofText([], 5)).toBe("");
    });

    it("formats 1 liker", () => {
      expect(formatSocialProofText(["alice"], 1)).toBe("Liked by @alice");
      expect(formatSocialProofText(["alice"], 1, "Favorited")).toBe(
        "Favorited by @alice"
      );
    });

    it("formats 2 likers", () => {
      expect(formatSocialProofText(["alice", "bob"], 2)).toBe(
        "Liked by @alice and @bob"
      );
    });

    it("formats 3 likers", () => {
      expect(formatSocialProofText(["alice", "bob", "carol"], 3)).toBe(
        "Liked by @alice, @bob and @carol"
      );
    });

    it("formats 4 likers (2 names and 2 others you follow)", () => {
      expect(formatSocialProofText(["alice", "bob", "carol"], 4)).toBe(
        "Liked by @alice, @bob and 2 others you follow"
      );
    });

    it("formats 5 likers (2 names and 3 others you follow)", () => {
      expect(formatSocialProofText(["alice", "bob", "carol"], 5)).toBe(
        "Liked by @alice, @bob and 3 others you follow"
      );
    });

    it("formats 10 likers with custom verb", () => {
      expect(
        formatSocialProofText(["alice", "bob", "carol"], 10, "Favorited")
      ).toBe("Favorited by @alice, @bob and 8 others you follow");
    });
  });

  describe("filterAndRankSocialProofLikers", () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";

    const baseCandidate: RawSocialProofCandidate = {
      userId: "00000000-0000-0000-0000-000000000002",
      username: "bob",
      displayName: "Bob",
      avatarColor: "text-primary",
      isPrivate: false,
      isSuspended: false,
      shareLikesWithFollowers: true,
      likedAt: new Date("2026-01-01T10:00:00Z"),
      isFollowedByViewer: true,
      isBlockedByViewer: false,
      isViewerBlockedByLiker: false,
    };

    it("returns empty display when viewerId is null or candidates empty", () => {
      expect(
        filterAndRankSocialProofLikers({
          candidates: [baseCandidate],
          viewerId: null,
        })
      ).toEqual({ likers: [], totalCount: 0, displayText: "" });

      expect(
        filterAndRankSocialProofLikers({ candidates: [], viewerId })
      ).toEqual({ likers: [], totalCount: 0, displayText: "" });
    });

    it("excludes the viewer itself", () => {
      const selfCandidate: RawSocialProofCandidate = {
        ...baseCandidate,
        userId: viewerId,
        username: "myself",
      };
      const result = filterAndRankSocialProofLikers({
        candidates: [selfCandidate],
        viewerId,
      });
      expect(result.totalCount).toBe(0);
      expect(result.likers).toHaveLength(0);
    });

    it("excludes likers not accepted-followed by the viewer", () => {
      const pendingFollow: RawSocialProofCandidate = {
        ...baseCandidate,
        isFollowedByViewer: false,
      };
      const result = filterAndRankSocialProofLikers({
        candidates: [pendingFollow],
        viewerId,
      });
      expect(result.totalCount).toBe(0);
    });

    it("excludes likers blocked in either direction", () => {
      const blockedByViewer: RawSocialProofCandidate = {
        ...baseCandidate,
        isBlockedByViewer: true,
      };
      expect(
        filterAndRankSocialProofLikers({
          candidates: [blockedByViewer],
          viewerId,
        }).totalCount
      ).toBe(0);

      const viewerBlockedByLiker: RawSocialProofCandidate = {
        ...baseCandidate,
        isViewerBlockedByLiker: true,
      };
      expect(
        filterAndRankSocialProofLikers({
          candidates: [viewerBlockedByLiker],
          viewerId,
        }).totalCount
      ).toBe(0);
    });

    it("excludes suspended likers", () => {
      const suspended: RawSocialProofCandidate = {
        ...baseCandidate,
        isSuspended: true,
      };
      expect(
        filterAndRankSocialProofLikers({ candidates: [suspended], viewerId })
          .totalCount
      ).toBe(0);
    });

    it("excludes likers whose shareLikesWithFollowers is false", () => {
      const noShare: RawSocialProofCandidate = {
        ...baseCandidate,
        shareLikesWithFollowers: false,
      };
      expect(
        filterAndRankSocialProofLikers({ candidates: [noShare], viewerId })
          .totalCount
      ).toBe(0);
    });

    it("allows private profile likers when accepted follower", () => {
      const privateFollowed: RawSocialProofCandidate = {
        ...baseCandidate,
        isPrivate: true,
        isFollowedByViewer: true,
      };
      const res = filterAndRankSocialProofLikers({
        candidates: [privateFollowed],
        viewerId,
      });
      expect(res.totalCount).toBe(1);
      expect(res.likers[0].username).toBe("bob");
    });

    it("orders likers with most recent likes first and caps avatars at 3", () => {
      const candidates: RawSocialProofCandidate[] = [
        {
          ...baseCandidate,
          userId: "u1",
          username: "user1",
          likedAt: new Date("2026-01-01T08:00:00Z"),
        },
        {
          ...baseCandidate,
          userId: "u2",
          username: "user2",
          likedAt: new Date("2026-01-01T12:00:00Z"), // newest
        },
        {
          ...baseCandidate,
          userId: "u3",
          username: "user3",
          likedAt: new Date("2026-01-01T10:00:00Z"), // 2nd newest
        },
        {
          ...baseCandidate,
          userId: "u4",
          username: "user4",
          likedAt: new Date("2026-01-01T09:00:00Z"), // 3rd newest
        },
      ];

      const res = filterAndRankSocialProofLikers({ candidates, viewerId });
      expect(res.totalCount).toBe(4);
      expect(res.likers).toHaveLength(3);
      expect(res.likers.map((l) => l.username)).toEqual([
        "user2",
        "user3",
        "user4",
      ]);
      expect(res.displayText).toBe(
        "Liked by @user2, @user3 and 2 others you follow"
      );
    });
  });
});
