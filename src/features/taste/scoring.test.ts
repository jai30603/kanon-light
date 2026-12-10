import { describe, it, expect } from "vitest";
import {
  isAgreement,
  pairPoints,
  matchPercent,
  confidenceBand,
  rankScore,
  isLowVariety,
  compareMatches,
  MatchCandidate,
} from "./scoring";

describe("Taste Circle Scoring & Confidence Rules", () => {
  it("calculates identical verdicts on 6 varied titles as 100%", () => {
    const verdictsA = [1, 2, 3, 4, 5, 6];
    const verdictsB = [1, 2, 3, 4, 5, 6];
    const points = verdictsA.reduce(
      (sum, vA, i) => sum + pairPoints(vA, verdictsB[i]),
      0
    );
    expect(points).toBe(30); // 6 * 5
    expect(matchPercent(points, verdictsA.length)).toBe(100);
  });

  it("calculates mirrored verdicts on 6 titles (4,4,3,1,1,2 vs 1,1,2,4,4,3) as 53%", () => {
    const verdictsA = [4, 4, 3, 1, 1, 2];
    const verdictsB = [1, 1, 2, 4, 4, 3];
    // pairs:
    // |4-1|=3 -> 2 pts
    // |4-1|=3 -> 2 pts
    // |3-2|=1 -> 4 pts
    // |1-4|=3 -> 2 pts
    // |1-4|=3 -> 2 pts
    // |2-3|=1 -> 4 pts
    // total = 16 points out of 30 (53.333% -> 53%)
    const points = verdictsA.reduce(
      (sum, vA, i) => sum + pairPoints(vA, verdictsB[i]),
      0
    );
    expect(points).toBe(16);
    expect(matchPercent(points, verdictsA.length)).toBe(53);
  });

  it("shows percentage at 5 shared titles, but does not show below 5 (returns null)", () => {
    // 5 shared
    const points5 = 5 * 5;
    expect(matchPercent(points5, 5)).toBe(100);

    // 4 shared
    const points4 = 4 * 5;
    expect(matchPercent(points4, 4)).toBeNull();
  });

  it("respects per-type minimum threshold at 2 (null) and 3 (shown)", () => {
    const minTypeShared = 3;
    // 2 shared anime
    expect(matchPercent(10, 2, minTypeShared)).toBeNull();
    // 3 shared anime
    expect(matchPercent(15, 3, minTypeShared)).toBe(100);
  });

  it("calculates both users all-GOAT on 8 titles as 100%", () => {
    const verdictsA = [6, 6, 6, 6, 6, 6, 6, 6];
    const verdictsB = [6, 6, 6, 6, 6, 6, 6, 6];
    const points = verdictsA.reduce(
      (sum, vA, i) => sum + pairPoints(vA, verdictsB[i]),
      0
    );
    expect(points).toBe(40);
    expect(matchPercent(points, 8)).toBe(100);
  });

  it("calculates one all-GOAT against one all-Peak on 8 as 80%", () => {
    const verdictsA = [6, 6, 6, 6, 6, 6, 6, 6];
    const verdictsB = [5, 5, 5, 5, 5, 5, 5, 5];
    // Each pair is |6-5|=1 -> 4 pts. 8 * 4 = 32 pts out of 40 (80%)
    const points = verdictsA.reduce(
      (sum, vA, i) => sum + pairPoints(vA, verdictsB[i]),
      0
    );
    expect(points).toBe(32);
    expect(matchPercent(points, 8)).toBe(80);
  });

  it("calculates one all-Peak against (4,4,3,2,1,4,3,2) on 8 as 78%", () => {
    const verdictsA = [4, 4, 4, 4, 4, 4, 4, 4];
    const verdictsB = [4, 4, 3, 2, 1, 4, 3, 2];
    // Points: 5 + 5 + 4 + 3 + 2 + 5 + 4 + 3 = 31 pts out of 40 (77.5% -> 78% round half-up)
    const points = verdictsA.reduce(
      (sum, vA, i) => sum + pairPoints(vA, verdictsB[i]),
      0
    );
    expect(points).toBe(31);
    expect(matchPercent(points, 8)).toBe(78);
  });

  it("verifies confidence boundaries at 9, 10, 24, and 25 shared titles", () => {
    expect(confidenceBand(4)).toBeNull();
    expect(confidenceBand(5)).toBe("early_read");
    expect(confidenceBand(9)).toBe("early_read");
    expect(confidenceBand(10)).toBe("solid");
    expect(confidenceBand(24)).toBe("solid");
    expect(confidenceBand(25)).toBe("very_solid");
    expect(confidenceBand(100)).toBe("very_solid");
  });

  it("verifies rounding half up for 62.5 and 88", () => {
    // 62.5% -> 63% (25 points on 8 titles = 25 / 40 = 62.5%)
    expect(matchPercent(25, 8)).toBe(63);

    // 88% (22 points on 5 titles = 22 / 25 = 88%)
    expect(matchPercent(22, 5)).toBe(88);
  });

  describe("Low Variety Tag Rules", () => {
    it("does not tag users with under 10 ratings even if 100% same verdict", () => {
      // 9 ratings, all Peak (100%)
      expect(isLowVariety([4, 4, 4, 4, 4, 4, 4, 4, 4])).toBe(false);
      expect(isLowVariety({ 4: 9 })).toBe(false);
    });

    it("does not tag users at exactly 80% one verdict (with 10 or more ratings)", () => {
      // Exactly 8 out of 10 is 80% -> must NOT be tagged
      const tenRatings = [4, 4, 4, 4, 4, 4, 4, 4, 3, 2];
      expect(isLowVariety(tenRatings)).toBe(false);
      expect(isLowVariety({ 4: 8, 3: 1, 2: 1 })).toBe(false);

      // Exactly 16 out of 20 is 80% -> must NOT be tagged
      expect(isLowVariety({ 4: 16, 2: 4 })).toBe(false);
    });

    it("tags users with MORE than 80% one verdict (e.g. 81% or 9 out of 11)", () => {
      // 9 out of 10 is 90% (> 80%)
      expect(isLowVariety([4, 4, 4, 4, 4, 4, 4, 4, 4, 3])).toBe(true);
      expect(isLowVariety({ 4: 9, 3: 1 })).toBe(true);

      // 81 out of 100 is 81% (> 80%)
      expect(isLowVariety({ 4: 81, 3: 19 })).toBe(true);

      // 9 out of 11 is 81.8% (> 80%)
      expect(isLowVariety({ 4: 9, 3: 2 })).toBe(true);
    });

    it("verifies that low variety tag changes no score, percentage, or ranking order", () => {
      const normalCandidate: MatchCandidate = {
        userId: "user-normal",
        rankScore: 0.85,
        sharedCount: 20,
        lowVariety: false,
      };
      const taggedCandidate: MatchCandidate = {
        userId: "user-tagged",
        rankScore: 0.85,
        sharedCount: 20,
        lowVariety: true,
      };

      // When scores and shared counts are equal, user-normal and user-tagged order deterministically by userId
      expect(compareMatches(normalCandidate, taggedCandidate)).toBeLessThan(0); // "user-normal" < "user-tagged"
      expect(compareMatches(taggedCandidate, normalCandidate)).toBeGreaterThan(
        0
      );
    });
  });

  describe("Ranking Score & Ordering", () => {
    it("ranks 91% on 24 shared above 100% on 5 shared (b = 0.65, k = 5)", () => {
      // User A: 91% on 24 shared
      // 24 * 5 = 120 max points. 109 / 120 = 90.83%
      // agreement = 109 / 5 = 21.8
      // rankScore = (21.8 + 5 * 0.65) / (24 + 5) = 25.05 / 29 = 0.8638
      const pointsA = 109;
      const sharedA = 24;
      const scoreA = rankScore(pointsA, sharedA, 5, 65);

      // User B: 100% on 5 shared
      // points = 25. agreement = 5.
      // rankScore = (5 + 5 * 0.65) / (5 + 5) = 8.25 / 10 = 0.825
      const pointsB = 25;
      const sharedB = 5;
      const scoreB = rankScore(pointsB, sharedB, 5, 65);

      expect(scoreA).toBeGreaterThan(scoreB);

      const candidateA: MatchCandidate = {
        userId: "user-24-shared",
        rankScore: scoreA,
        sharedCount: sharedA,
      };
      const candidateB: MatchCandidate = {
        userId: "user-5-shared",
        rankScore: scoreB,
        sharedCount: sharedB,
      };

      expect(compareMatches(candidateA, candidateB)).toBeLessThan(0); // candidateA ranks first
    });

    it("resolves identical rank scores by shared count descending, then user id ascending", () => {
      const candidate1: MatchCandidate = {
        userId: "user-z",
        rankScore: 0.8,
        sharedCount: 15,
      };
      const candidate2: MatchCandidate = {
        userId: "user-a",
        rankScore: 0.8,
        sharedCount: 12,
      };
      const candidate3: MatchCandidate = {
        userId: "user-b",
        rankScore: 0.8,
        sharedCount: 12,
      };

      const list = [candidate2, candidate1, candidate3];
      list.sort(compareMatches);

      // candidate1 has higher shared count (15 > 12)
      // candidate2 and candidate3 have same rank and same count, user-a < user-b
      expect(list).toEqual([candidate1, candidate2, candidate3]);
    });

    it("produces deterministic order: the same input gives the same order twice", () => {
      const list: MatchCandidate[] = [
        { userId: "usr-c", rankScore: 0.75, sharedCount: 10 },
        { userId: "usr-a", rankScore: 0.9, sharedCount: 15 },
        { userId: "usr-b", rankScore: 0.9, sharedCount: 15 },
        { userId: "usr-d", rankScore: 0.75, sharedCount: 8 },
      ];

      const run1 = [...list].sort(compareMatches);
      const run2 = [...list].sort(compareMatches);

      expect(run1).toEqual(run2);
      expect(run1.map((c) => c.userId)).toEqual([
        "usr-a",
        "usr-b",
        "usr-c",
        "usr-d",
      ]);
    });
  });
});

describe("isAgreement", () => {
  it("agrees within one tier and differs from two tiers apart", () => {
    expect(isAgreement(5, 5)).toBe(true);
    expect(isAgreement(5, 4)).toBe(true);
    expect(isAgreement(3, 5)).toBe(false); // Decent vs Peak
    expect(isAgreement(1, 6)).toBe(false);
  });

  it("splits every pair into exactly one list", () => {
    for (let a = 1; a <= 6; a++) {
      for (let b = 1; b <= 6; b++) {
        const agree = isAgreement(a, b);
        const differ = Math.abs(a - b) >= 2;
        expect(agree).toBe(!differ);
      }
    }
  });
});
