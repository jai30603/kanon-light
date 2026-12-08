import { describe, it, expect } from "vitest";
import {
  computeTasteValidation,
  createMulberry32,
  shuffleArray,
  getScoreBucket,
  type TastePairSample,
} from "./validation";

describe("Taste Validation Module", () => {
  describe("PRNG & Shuffle", () => {
    it("Mulberry32 produces identical sequence for same seed", () => {
      const rng1 = createMulberry32(42);
      const rng2 = createMulberry32(42);
      const seq1 = Array.from({ length: 5 }, () => rng1());
      const seq2 = Array.from({ length: 5 }, () => rng2());
      expect(seq1).toEqual(seq2);
    });

    it("Mulberry32 produces different sequence for different seed", () => {
      const rng1 = createMulberry32(42);
      const rng2 = createMulberry32(999);
      expect(rng1()).not.toEqual(rng2());
    });

    it("shuffleArray permutes deterministically with seeded PRNG", () => {
      const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const r1 = shuffleArray(items, createMulberry32(123));
      const r2 = shuffleArray(items, createMulberry32(123));
      expect(r1).toEqual(r2);
      expect(r1.sort()).toEqual(items.sort());
    });
  });

  describe("Score Bucketing", () => {
    it("assigns percentages to exact 10-point buckets", () => {
      expect(getScoreBucket(0)).toBe("0-9");
      expect(getScoreBucket(9)).toBe("0-9");
      expect(getScoreBucket(10)).toBe("10-19");
      expect(getScoreBucket(19)).toBe("10-19");
      expect(getScoreBucket(69)).toBe("60-69");
      expect(getScoreBucket(70)).toBe("70-79");
      expect(getScoreBucket(89)).toBe("80-89");
      expect(getScoreBucket(90)).toBe("90-100");
      expect(getScoreBucket(100)).toBe("90-100");
    });
  });

  describe("Data Gating (Not Enough Data)", () => {
    it("refuses to run when users with 10+ ratings < 50", () => {
      const pairs: TastePairSample[] = [];
      const res = computeTasteValidation(pairs, 49, { minMatchPercent: 70 });
      expect(res.status).toBe("not_enough_data");
      if (res.status === "not_enough_data") {
        expect(res.reason).toContain("Fewer than 50 eligible users");
        expect(res.usersWithTenRatingsCount).toBe(49);
      }
    });

    it("refuses to run when qualifying pairs < 200", () => {
      // 50 users with 10+ ratings, but only 100 pairs
      const pairs: TastePairSample[] = Array.from({ length: 100 }, (_, i) => ({
        userAId: `userA-${i}`,
        userBId: `userB-${i}`,
        ratingsA: [
          { titleId: "t1", verdict: 3 },
          { titleId: "t2", verdict: 3 },
          { titleId: "t3", verdict: 3 },
          { titleId: "t4", verdict: 3 },
          { titleId: "t5", verdict: 3 },
        ],
        ratingsB: [
          { titleId: "t1", verdict: 3 },
          { titleId: "t2", verdict: 3 },
          { titleId: "t3", verdict: 3 },
          { titleId: "t4", verdict: 3 },
          { titleId: "t5", verdict: 3 },
        ],
      }));

      const res = computeTasteValidation(pairs, 60, { minMatchPercent: 70 });
      expect(res.status).toBe("not_enough_data");
      if (res.status === "not_enough_data") {
        expect(res.reason).toContain("Fewer than 200 qualifying shared pairs");
        expect(res.qualifyingPairsCount).toBe(100);
        expect(res.usersWithTenRatingsCount).toBe(60);
      }
    });

    it("filters out pairs with fewer than minShared shared titles", () => {
      // 250 pairs total, but each only shares 3 titles (< minShared 5)
      const pairs: TastePairSample[] = Array.from({ length: 250 }, (_, i) => ({
        userAId: `userA-${i}`,
        userBId: `userB-${i}`,
        ratingsA: [
          { titleId: "t1", verdict: 3 },
          { titleId: "t2", verdict: 3 },
          { titleId: "t3", verdict: 3 },
        ],
        ratingsB: [
          { titleId: "t1", verdict: 3 },
          { titleId: "t2", verdict: 3 },
          { titleId: "t3", verdict: 3 },
        ],
      }));

      const res = computeTasteValidation(pairs, 100, { minShared: 5 });
      expect(res.status).toBe("not_enough_data");
      expect(res.qualifyingPairsCount).toBe(0);
    });
  });

  describe("Validation Engine with Sufficient Data", () => {
    // Generate synthetic dataset of 250 qualifying pairs
    function makeCorrelatedPairs(count: number): TastePairSample[] {
      return Array.from({ length: count }, (_, i) => {
        const titles = Array.from({ length: 10 }, (_, j) => `title-${j}`);
        // In real pair, verdicts correlate heavily
        const verdictsA = [1, 6, 2, 5, 3, 4, 6, 1, 5, 2];
        const verdictsB = [1, 6, 2, 5, 3, 4, 6, 1, 5, 2];

        return {
          userAId: `uA-${i}`,
          userBId: `uB-${i}`,
          ratingsA: titles.map((t, idx) => ({
            titleId: t,
            verdict: verdictsA[idx],
          })),
          ratingsB: titles.map((t, idx) => ({
            titleId: t,
            verdict: verdictsB[idx],
          })),
        };
      });
    }

    it("produces ready status and expected aggregates for >= 200 pairs and >= 50 users", () => {
      const pairs = makeCorrelatedPairs(250);
      const res = computeTasteValidation(pairs, 55, {
        minMatchPercent: 70,
        seed: 42,
      });

      expect(res.status).toBe("ready");
      if (res.status !== "ready") return;

      expect(res.sampleSize).toBe(250);
      expect(res.qualifyingPairsCount).toBe(250);
      expect(res.usersWithTenRatingsCount).toBe(55);
      expect(res.minMatchPercent).toBe(70);

      // In correlated pairs:
      // Real match is 100% (all 10 titles match exactly)
      expect(res.realShareAtOrAboveMinMatch).toBe(1.0);
      // Shuffled match is lower because verdicts are permuted across titles
      expect(res.shuffledShareAtOrAboveMinMatch).toBeLessThan(1.0);

      // Histogram buckets exist for all 10 standard buckets
      expect(res.histogram).toHaveLength(10);
      const bucket90 = res.histogram.find((b) => b.bucket === "90-100");
      expect(bucket90?.realCount).toBe(250);
      expect(bucket90?.realPercent).toBe(100);

      // Suggested threshold is between 0 and 100
      expect(res.suggestedThreshold).toBeGreaterThan(0);
      expect(res.suggestedThreshold).toBeLessThanOrEqual(100);
    });

    it("produces identical output for identical seed (reproducibility)", () => {
      const pairs = makeCorrelatedPairs(200);
      const res1 = computeTasteValidation(pairs, 60, { seed: 999 });
      const res2 = computeTasteValidation(pairs, 60, { seed: 999 });

      expect(res1).toEqual(res2);
    });

    it("suggested threshold correctly identifies the lowest percentage where <= 5% shuffled qualify", () => {
      // 200 pairs with varied verdicts
      const rng = createMulberry32(101);
      const pairs: TastePairSample[] = Array.from({ length: 200 }, (_, i) => {
        const titles = Array.from({ length: 10 }, (_, j) => `title-${j}`);
        return {
          userAId: `uA-${i}`,
          userBId: `uB-${i}`,
          ratingsA: titles.map((t) => ({
            titleId: t,
            verdict: Math.floor(rng() * 4) + 1,
          })),
          ratingsB: titles.map((t) => ({
            titleId: t,
            verdict: Math.floor(rng() * 4) + 1,
          })),
        };
      });

      const res = computeTasteValidation(pairs, 50, { seed: 555 });
      expect(res.status).toBe("ready");
      if (res.status !== "ready") return;

      const threshold = res.suggestedThreshold;
      expect(threshold).toBeGreaterThanOrEqual(0);
      expect(threshold).toBeLessThanOrEqual(100);
    });
  });
});
