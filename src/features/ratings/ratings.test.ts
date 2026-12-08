import { describe, it, expect } from "vitest";
import { rateTitleSchema, removeRatingSchema } from "@/lib/validation/ratings";
import { VERDICT_CONFIG, VERDICT_LEVELS } from "@/lib/verdict-config";

const VALID_UUID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

describe("Phase 5: Ratings & Verdict Validation", () => {
  describe("Verdict Theme Decoupling", () => {
    it("ensures all 6 verdict levels have unique, fixed theme-independent colors", () => {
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

      // Assert all 6 tiers have mutually distinct colors
      expect(colorVars.size).toBe(6);
      expect(textClasses.size).toBe(6);
    });
  });

  describe("rateTitleSchema", () => {
    it("accepts valid verdict levels 1 through 6", () => {
      const validVerdicts = [1, 2, 3, 4, 5, 6] as const;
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

    it("rejects verdict numbers outside 1..6 (0, 7, negative numbers, floats)", () => {
      const invalidVerdicts = [0, 7, -1, 2.5, 99];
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
    // Rescaled formula: score = ((average_tier - 1) / 5) * 10
    function computeTenPointScore(dist: {
      1: number;
      2: number;
      3: number;
      4: number;
      5: number;
      6: number;
    }) {
      const total = dist[1] + dist[2] + dist[3] + dist[4] + dist[5] + dist[6];
      if (total === 0) return "0.0";
      const avgTier =
        (dist[1] * 1 +
          dist[2] * 2 +
          dist[3] * 3 +
          dist[4] * 4 +
          dist[5] * 5 +
          dist[6] * 6) /
        total;
      const weightedScore = Math.max(0, Math.min(10, ((avgTier - 1) / 5) * 10));
      return weightedScore.toFixed(1);
    }

    it("maps pure verdict tiers to exact 0-10 scale benchmarks", () => {
      // All Skip (1) -> ((1-1)/5)*10 = 0.0
      expect(computeTenPointScore({ 1: 5, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 })).toBe(
        "0.0"
      );
      // All Not for Me (2) -> ((2-1)/5)*10 = 2.0
      expect(computeTenPointScore({ 1: 0, 2: 5, 3: 0, 4: 0, 5: 0, 6: 0 })).toBe(
        "2.0"
      );
      // All One Time (3) -> ((3-1)/5)*10 = 4.0
      expect(computeTenPointScore({ 1: 0, 2: 0, 3: 5, 4: 0, 5: 0, 6: 0 })).toBe(
        "4.0"
      );
      // All Solid (4) -> ((4-1)/5)*10 = 6.0
      expect(computeTenPointScore({ 1: 0, 2: 0, 3: 0, 4: 5, 5: 0, 6: 0 })).toBe(
        "6.0"
      );
      // All Masterpiece (5) -> ((5-1)/5)*10 = 8.0
      expect(computeTenPointScore({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 5, 6: 0 })).toBe(
        "8.0"
      );
      // All Goated (6) -> ((6-1)/5)*10 = 10.0
      expect(computeTenPointScore({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 5 })).toBe(
        "10.0"
      );
    });

    it("correctly calculates weighted composite scores for mixed distributions", () => {
      const dist = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 2, 6: 1 }; // Total 10, sum = 37, avgTier = 3.7
      // ((3.7 - 1) / 5) * 10 = 5.4
      expect(computeTenPointScore(dist)).toBe("5.4");
    });

    it("correctly simulates trigger update on verdict shift (Masterpiece -> Goated)", () => {
      const state = { v1: 0, v2: 0, v3: 1, v4: 2, v5: 1, v6: 0, total: 4 }; // avg = 16/4 = 4.0 -> 6.0
      expect(
        computeTenPointScore({
          1: state.v1,
          2: state.v2,
          3: state.v3,
          4: state.v4,
          5: state.v5,
          6: state.v6,
        })
      ).toBe("6.0");

      // User changes from v5 to v6:
      const nextState = {
        ...state,
        v5: state.v5 - 1,
        v6: state.v6 + 1,
      };

      expect(nextState.v5).toBe(0);
      expect(nextState.v6).toBe(1);
      expect(nextState.total).toBe(4);
      // next avg = 17/4 = 4.25 -> ((4.25-1)/5)*10 = 6.5
      expect(
        computeTenPointScore({
          1: nextState.v1,
          2: nextState.v2,
          3: nextState.v3,
          4: nextState.v4,
          5: nextState.v5,
          6: nextState.v6,
        })
      ).toBe("6.5");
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
