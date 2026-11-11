/**
 * Pure statistical validation module for Taste Circle matching.
 *
 * Compares real user pair match percentages against a randomized baseline where
 * User B's verdicts are permuted across their rated titles using a seeded PRNG.
 * Produces:
 * - Real vs shuffled score distributions in 10-point buckets
 * - Share of pairs at or above minMatchPercent in each distribution
 * - Suggested threshold: lowest integer percentage where <= 5% of shuffled pairs qualify
 *
 * Invariant: Returns "not_enough_data" if qualifying pairs < 200 or users with 10+ ratings < 50.
 */

import { pairPoints, matchPercent, DEFAULT_MIN_SHARED } from "./scoring";

export interface UserRating {
  titleId: string;
  verdict: number;
}

export interface TastePairSample {
  userAId: string;
  userBId: string;
  ratingsA: UserRating[];
  ratingsB: UserRating[];
}

export interface ValidationHistogramBucket {
  bucket: string;
  realCount: number;
  realPercent: number; // 0 to 100, 1 decimal place
  shuffledCount: number;
  shuffledPercent: number; // 0 to 100, 1 decimal place
}

export interface ValidationOptions {
  seed?: number;
  minShared?: number;
  minMatchPercent?: number;
}

export type TasteValidationResult =
  | {
      status: "ready";
      sampleSize: number;
      histogram: ValidationHistogramBucket[];
      realShareAtOrAboveMinMatch: number; // 0 to 1
      shuffledShareAtOrAboveMinMatch: number; // 0 to 1
      minMatchPercent: number;
      suggestedThreshold: number;
      usersWithTenRatingsCount: number;
      qualifyingPairsCount: number;
    }
  | {
      status: "not_enough_data";
      reason: string;
      usersWithTenRatingsCount: number;
      qualifyingPairsCount: number;
    };

export const STANDARD_BUCKETS = [
  "0-9",
  "10-19",
  "20-29",
  "30-39",
  "40-49",
  "50-59",
  "60-69",
  "70-79",
  "80-89",
  "90-100",
] as const;

export function getScoreBucket(pct: number): string {
  if (pct < 10) return "0-9";
  if (pct < 20) return "10-19";
  if (pct < 30) return "20-29";
  if (pct < 40) return "30-39";
  if (pct < 50) return "40-49";
  if (pct < 60) return "50-59";
  if (pct < 70) return "60-69";
  if (pct < 80) return "70-79";
  if (pct < 90) return "80-89";
  return "90-100";
}

/**
 * 32-bit Mulberry32 seeded pseudo-random number generator.
 * Deterministic and fast with 32-bit state.
 */
export function createMulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return function next(): number {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates array shuffle using a custom random number generator.
 */
export function shuffleArray<T>(array: T[], random: () => number): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Computes taste validation on a sample of user pairs against a shuffled baseline.
 */
export function computeTasteValidation(
  pairs: TastePairSample[],
  usersWithTenRatingsCount: number,
  options: ValidationOptions = {}
): TasteValidationResult {
  const minShared = options.minShared ?? DEFAULT_MIN_SHARED;
  const minMatchPercent = options.minMatchPercent ?? 70;
  const seed = options.seed ?? 12345;
  const prng = createMulberry32(seed);

  // 1. Identify qualifying pairs with at least minShared overlapping titles
  interface PairCalculation {
    sharedCount: number;
    realScore: number;
    shuffledScore: number;
  }

  const qualifyingCalculations: PairCalculation[] = [];

  for (const pair of pairs) {
    const mapA = new Map<string, number>();
    for (const r of pair.ratingsA) {
      mapA.set(r.titleId, r.verdict);
    }

    // Identify shared titles
    const sharedTitles: Array<{ titleId: string; verdictA: number }> = [];
    for (const r of pair.ratingsB) {
      const verdictA = mapA.get(r.titleId);
      if (verdictA !== undefined) {
        sharedTitles.push({ titleId: r.titleId, verdictA });
      }
    }

    if (sharedTitles.length < minShared) {
      continue;
    }

    const sharedCount = sharedTitles.length;

    // Real score
    let realPoints = 0;
    const ratingsBMap = new Map<string, number>();
    for (const r of pair.ratingsB) {
      ratingsBMap.set(r.titleId, r.verdict);
    }

    for (const shared of sharedTitles) {
      const verdictB = ratingsBMap.get(shared.titleId)!;
      realPoints += pairPoints(shared.verdictA, verdictB);
    }

    const realScore = matchPercent(realPoints, sharedCount, minShared);
    if (realScore === null) continue;

    // Shuffled score: permute User B's verdicts across User B's titles
    const bVerdicts = pair.ratingsB.map((r) => r.verdict);
    const shuffledVerdicts = shuffleArray(bVerdicts, prng);

    const shuffledBMap = new Map<string, number>();
    for (let i = 0; i < pair.ratingsB.length; i++) {
      shuffledBMap.set(pair.ratingsB[i].titleId, shuffledVerdicts[i]);
    }

    let shuffledPoints = 0;
    for (const shared of sharedTitles) {
      const shuffledBVerdict = shuffledBMap.get(shared.titleId)!;
      shuffledPoints += pairPoints(shared.verdictA, shuffledBVerdict);
    }

    const shuffledScore = matchPercent(shuffledPoints, sharedCount, minShared);
    if (shuffledScore === null) continue;

    qualifyingCalculations.push({
      sharedCount,
      realScore,
      shuffledScore,
    });
  }

  const qualifyingPairsCount = qualifyingCalculations.length;

  // 2. Gate check: must have >= 50 users with 10+ ratings AND >= 200 qualifying pairs
  if (usersWithTenRatingsCount < 50 || qualifyingPairsCount < 200) {
    return {
      status: "not_enough_data",
      reason:
        usersWithTenRatingsCount < 50
          ? `Fewer than 50 eligible users have 10+ ratings (${usersWithTenRatingsCount} found, 50 required).`
          : `Fewer than 200 qualifying shared pairs available (${qualifyingPairsCount} found, 200 required).`,
      usersWithTenRatingsCount,
      qualifyingPairsCount,
    };
  }

  // 3. Bucket calculations into 10-point histograms
  const realCounts: Record<string, number> = {};
  const shuffledCounts: Record<string, number> = {};
  for (const b of STANDARD_BUCKETS) {
    realCounts[b] = 0;
    shuffledCounts[b] = 0;
  }

  let realAboveMinMatch = 0;
  let shuffledAboveMinMatch = 0;

  for (const calc of qualifyingCalculations) {
    const realBucket = getScoreBucket(calc.realScore);
    realCounts[realBucket] = (realCounts[realBucket] || 0) + 1;
    if (calc.realScore >= minMatchPercent) {
      realAboveMinMatch++;
    }

    const shuffledBucket = getScoreBucket(calc.shuffledScore);
    shuffledCounts[shuffledBucket] = (shuffledCounts[shuffledBucket] || 0) + 1;
    if (calc.shuffledScore >= minMatchPercent) {
      shuffledAboveMinMatch++;
    }
  }

  const histogram: ValidationHistogramBucket[] = STANDARD_BUCKETS.map((b) => {
    const rCount = realCounts[b] || 0;
    const sCount = shuffledCounts[b] || 0;
    return {
      bucket: b,
      realCount: rCount,
      realPercent: Math.round((1000 * rCount) / qualifyingPairsCount) / 10,
      shuffledCount: sCount,
      shuffledPercent: Math.round((1000 * sCount) / qualifyingPairsCount) / 10,
    };
  });

  const realShareAtOrAboveMinMatch =
    Math.round((1000 * realAboveMinMatch) / qualifyingPairsCount) / 1000;
  const shuffledShareAtOrAboveMinMatch =
    Math.round((1000 * shuffledAboveMinMatch) / qualifyingPairsCount) / 1000;

  // 4. Suggested threshold: lowest integer percentage where at most 5% of shuffled pairs qualify
  let suggestedThreshold = 100;
  for (let t = 0; t <= 100; t++) {
    let qualifyingShuffled = 0;
    for (const calc of qualifyingCalculations) {
      if (calc.shuffledScore >= t) {
        qualifyingShuffled++;
      }
    }
    const share = qualifyingShuffled / qualifyingPairsCount;
    if (share <= 0.05) {
      suggestedThreshold = t;
      break;
    }
  }

  return {
    status: "ready",
    sampleSize: qualifyingPairsCount,
    histogram,
    realShareAtOrAboveMinMatch,
    shuffledShareAtOrAboveMinMatch,
    minMatchPercent,
    suggestedThreshold,
    usersWithTenRatingsCount,
    qualifyingPairsCount,
  };
}
