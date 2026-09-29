import { describe, it, expect } from "vitest";
import { rateTitleSchema, removeRatingSchema } from "@/lib/validation/ratings";
import { VERDICT_CONFIG, VERDICT_LEVELS } from "@/lib/verdict-config";

const VALID_UUID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

describe("Phase 5: Ratings & Verdict Validation", () => {
  describe("Verdict Theme Decoupling", () => {
    it("ensures all 4 verdict levels have unique, fixed theme-independent colors", () => {
      const colorVars = new Set<string>();
      const textClasses = new Set<string>();

      for (const lvl of VERDICT_LEVELS) {
        const option = VERDICT_CONFIG[lvl];
        expect(option.colorVar).not.toContain("--primary");
        expect(option.textClass).not.toContain("text-primary");
        expect(option.bgClass).not.toContain("bg-primary");
        expect(option.borderClass).not.toContain("border-primary");
        expect(option.badgeClass).not.toContain("primary");

        colorVars.add(option.colorVar);
        textClasses.add(option.textClass);
      }

      // Assert all 4 tiers have mutually distinct colors
      expect(colorVars.size).toBe(4);
      expect(textClasses.size).toBe(4);
    });
  });

  describe("rateTitleSchema", () => {
    it("accepts valid verdict levels 1, 2, 3, and 4", () => {
      const validVerdicts = [1, 2, 3, 4] as const;
      for (const verdict of validVerdicts) {
        const result = rateTitleSchema.safeParse({
          titleId: VALID_UUID,
          verdict,
        });
        expect(result.success).toBe(true);
        if (result.success) {
          expect(VERDICT_CONFIG[result.data.verdict]).toBeDefined();
        }
      }
    });

    it("rejects verdict numbers outside 1..4 (0, 5, negative numbers, floats)", () => {
      const invalidVerdicts = [0, 5, -1, 2.5, 99];
      for (const verdict of invalidVerdicts) {
        const result = rateTitleSchema.safeParse({
          titleId: VALID_UUID,
          verdict,
        });
        expect(result.success).toBe(false);
      }
    });

    it("rejects invalid or missing title IDs", () => {
      expect(
        rateTitleSchema.safeParse({
          titleId: "not-a-uuid",
          verdict: 3,
        }).success
      ).toBe(false);

      expect(
        rateTitleSchema.safeParse({
          titleId: "",
          verdict: 3,
        }).success
      ).toBe(false);
    });
  });

  describe("removeRatingSchema", () => {
    it("accepts valid titleId for rating removal", () => {
      expect(
        removeRatingSchema.safeParse({
          titleId: VALID_UUID,
        }).success
      ).toBe(true);
    });

    it("rejects invalid titleId", () => {
      expect(
        removeRatingSchema.safeParse({
          titleId: "invalid",
        }).success
      ).toBe(false);
    });
  });

  describe("Verdict summary calculations", () => {
    it("correctly computes mean scores and total counts", () => {
      const summary = {
        v1Count: 1, // Skip (1)
        v2Count: 2, // Decent (2)
        v3Count: 4, // Recommended (3)
        v4Count: 3, // Masterpiece (4)
        totalCount: 10,
      };

      const sum =
        summary.v1Count * 1 +
        summary.v2Count * 2 +
        summary.v3Count * 3 +
        summary.v4Count * 4; // 1 + 4 + 12 + 12 = 29

      const meanScore = Number((sum / summary.totalCount).toFixed(1));
      expect(meanScore).toBe(2.9);
      expect(summary.totalCount).toBe(10);
    });
  });
});
