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

  describe("Verdict summary calculations & rescaled 0-10 point scale formula", () => {
    // Rescaled formula: score = ((average_tier - 1) / 3) * 10
    function computeTenPointScore(dist: {
      1: number;
      2: number;
      3: number;
      4: number;
    }) {
      const total = dist[1] + dist[2] + dist[3] + dist[4];
      if (total === 0) return "0.0";
      const avgTier =
        (dist[1] * 1 + dist[2] * 2 + dist[3] * 3 + dist[4] * 4) / total;
      const weightedScore = Math.max(0, Math.min(10, ((avgTier - 1) / 3) * 10));
      return weightedScore.toFixed(1);
    }

    it("maps pure verdict tiers to exact 0-10 scale benchmarks", () => {
      // All Skip (1) -> ((1-1)/3)*10 = 0.0
      expect(computeTenPointScore({ 1: 5, 2: 0, 3: 0, 4: 0 })).toBe("0.0");
      // All Decent (2) -> ((2-1)/3)*10 = 3.333 -> 3.3
      expect(computeTenPointScore({ 1: 0, 2: 5, 3: 0, 4: 0 })).toBe("3.3");
      // All Recommended (3) -> ((3-1)/3)*10 = 6.666 -> 6.7
      expect(computeTenPointScore({ 1: 0, 2: 0, 3: 5, 4: 0 })).toBe("6.7");
      // All Masterpiece (4) -> ((4-1)/3)*10 = 10.0
      expect(computeTenPointScore({ 1: 0, 2: 0, 3: 0, 4: 5 })).toBe("10.0");
    });

    it("correctly calculates weighted composite scores for mixed distributions", () => {
      const dist = { 1: 1, 2: 2, 3: 4, 4: 3 }; // Total 10, sum = 29, avgTier = 2.9
      // ((2.9 - 1) / 3) * 10 = (1.9 / 3) * 10 = 6.333 -> 6.3
      expect(computeTenPointScore(dist)).toBe("6.3");
    });

    it("correctly simulates trigger update on verdict shift (Recommended -> Masterpiece)", () => {
      const state = { v1: 0, v2: 1, v3: 2, v4: 1, total: 4 }; // avg = 12/4 = 3.0 -> ((3-1)/3)*10 = 6.7
      expect(
        computeTenPointScore({
          1: state.v1,
          2: state.v2,
          3: state.v3,
          4: state.v4,
        })
      ).toBe("6.7");

      // User changes from v3 to v4:
      const nextState = {
        v1: state.v1,
        v2: state.v2,
        v3: state.v3 - 1,
        v4: state.v4 + 1,
        total: state.total, // unchanged
      };

      expect(nextState.v3).toBe(1);
      expect(nextState.v4).toBe(2);
      expect(nextState.total).toBe(4);
      // next avg = 13/4 = 3.25 -> ((3.25-1)/3)*10 = 7.5
      expect(
        computeTenPointScore({
          1: nextState.v1,
          2: nextState.v2,
          3: nextState.v3,
          4: nextState.v4,
        })
      ).toBe("7.5");
    });

    it("correctly simulates trigger deletion decrement", () => {
      const state = { v1: 0, v2: 1, v3: 2, v4: 1, total: 4 };
      // User deletes rating v4:
      const nextState = {
        ...state,
        v4: state.v4 - 1,
        total: state.total - 1,
      };

      expect(nextState.v4).toBe(0);
      expect(nextState.total).toBe(3);
      expect(nextState.total).toBeGreaterThanOrEqual(3);
    });
  });
});
