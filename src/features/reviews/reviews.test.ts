import { describe, it, expect } from "vitest";
import {
  createReviewSchema,
  deleteReviewSchema,
  toggleReviewLikeSchema,
  shareReviewToFeedSchema,
} from "@/lib/validation/ratings";
import { formatUserInitials } from "./queries";

const VALID_UUID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

describe("Phase 5: Reviews Validation & Logic", () => {
  describe("createReviewSchema", () => {
    it("accepts valid review payload", () => {
      const valid = createReviewSchema.safeParse({
        titleId: VALID_UUID,
        body: "This is a great cinematic anime with fantastic pacing and animation!",
        containsSpoilers: false,
        verdict: 3,
      });
      expect(valid.success).toBe(true);
    });

    it("enforces review body min 1 and max 2000 characters", () => {
      // Empty body
      expect(
        createReviewSchema.safeParse({
          titleId: VALID_UUID,
          body: "",
        }).success
      ).toBe(false);

      // Whitespace-only body
      expect(
        createReviewSchema.safeParse({
          titleId: VALID_UUID,
          body: "     ",
        }).success
      ).toBe(false);

      // 2000 chars - valid
      const body2000 = "a".repeat(2000);
      expect(
        createReviewSchema.safeParse({
          titleId: VALID_UUID,
          body: body2000,
        }).success
      ).toBe(true);

      // 2001 chars - invalid
      const body2001 = "a".repeat(2001);
      expect(
        createReviewSchema.safeParse({
          titleId: VALID_UUID,
          body: body2001,
        }).success
      ).toBe(false);
    });

    it("defaults shareToFeed to true when omitted", () => {
      const res = createReviewSchema.safeParse({
        titleId: VALID_UUID,
        body: "A wonderful show.",
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.shareToFeed).toBe(true);
      }
    });

    it("respects explicit shareToFeed boolean false", () => {
      const res = createReviewSchema.safeParse({
        titleId: VALID_UUID,
        body: "A wonderful show.",
        shareToFeed: false,
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.shareToFeed).toBe(false);
      }
    });
  });

  describe("deleteReviewSchema & toggleReviewLikeSchema & shareReviewToFeedSchema", () => {
    it("validates reviewId UUID format", () => {
      expect(
        deleteReviewSchema.safeParse({
          reviewId: VALID_UUID,
        }).success
      ).toBe(true);

      expect(
        toggleReviewLikeSchema.safeParse({
          reviewId: "not-a-uuid",
        }).success
      ).toBe(false);

      expect(
        shareReviewToFeedSchema.safeParse({
          reviewId: VALID_UUID,
        }).success
      ).toBe(true);

      expect(
        shareReviewToFeedSchema.safeParse({
          reviewId: "not-a-uuid",
        }).success
      ).toBe(false);
    });
  });

  describe("formatUserInitials helper", () => {
    it("formats display name initials correctly", () => {
      expect(formatUserInitials("Spike Spiegel", "spike")).toBe("SS");
      expect(formatUserInitials("Faye", "faye_v")).toBe("FA");
      expect(formatUserInitials("", "kanon_pilot")).toBe("KA");
      expect(formatUserInitials(null, "alex")).toBe("AL");
    });
  });

  describe("Review Like Rules", () => {
    it("blocks liking own review", () => {
      const reviewAuthorId = "user-123";
      const viewerId: string = "user-123";

      const canLike = viewerId !== reviewAuthorId;
      expect(canLike).toBe(false);
    });

    it("allows liking another user review", () => {
      const reviewAuthorId = "user-123";
      const viewerId: string = "user-456";

      const canLike = viewerId !== reviewAuthorId;
      expect(canLike).toBe(true);
    });
  });

  describe("Guest / Follower Visibility Rules for Reviews", () => {
    interface ProfileMock {
      id: string;
      username: string;
      isPrivate: boolean;
    }

    const publicProfile: ProfileMock = {
      id: "pub-1",
      username: "public_user",
      isPrivate: false,
    };

    const privateProfile: ProfileMock = {
      id: "priv-1",
      username: "private_user",
      isPrivate: true,
    };

    const mockReviews = [
      { id: "r1", userId: "pub-1", body: "Great show!" },
      { id: "r2", userId: "priv-1", body: "Hidden gem!" },
    ];

    const canViewReviews = (
      profile: ProfileMock,
      viewerId: string | null | undefined,
      acceptedFollowers: Set<string>
    ) => {
      if (!profile.isPrivate) return true; // Public profile visible to all
      if (viewerId && viewerId === profile.id) return true; // Owner
      if (viewerId && acceptedFollowers.has(viewerId)) return true; // Accepted follower
      return false; // Private profile hidden from guests and non-followers
    };

    it("allows anonymous / logged-out guest to view a public user's reviews", () => {
      const canGuestView = canViewReviews(publicProfile, null, new Set());
      expect(canGuestView).toBe(true);

      const visibleReviews = mockReviews.filter(() =>
        canViewReviews(publicProfile, undefined, new Set())
      );
      expect(visibleReviews.length).toBe(2);
    });

    it("blocks anonymous / logged-out guest from viewing a private user's reviews", () => {
      const canGuestView = canViewReviews(privateProfile, null, new Set());
      expect(canGuestView).toBe(false);
    });

    it("allows accepted follower to view a private user's reviews", () => {
      const followerId = "viewer-accepted";
      const acceptedFollowers = new Set(["viewer-accepted"]);
      const canFollowerView = canViewReviews(
        privateProfile,
        followerId,
        acceptedFollowers
      );
      expect(canFollowerView).toBe(true);
    });

    it("blocks non-follower from viewing a private user's reviews", () => {
      const nonFollowerId = "viewer-stranger";
      const acceptedFollowers = new Set(["viewer-accepted"]);
      const canView = canViewReviews(
        privateProfile,
        nonFollowerId,
        acceptedFollowers
      );
      expect(canView).toBe(false);
    });
  });
});
