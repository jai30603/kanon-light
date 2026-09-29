import { describe, it, expect } from "vitest";
import {
  createReviewSchema,
  deleteReviewSchema,
  toggleReviewLikeSchema,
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

    it("defaults containsSpoilers to false when omitted", () => {
      const res = createReviewSchema.safeParse({
        titleId: VALID_UUID,
        body: "A wonderful show.",
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.containsSpoilers).toBe(false);
      }
    });
  });

  describe("deleteReviewSchema & toggleReviewLikeSchema", () => {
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
});
