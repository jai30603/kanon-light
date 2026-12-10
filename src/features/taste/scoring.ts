/**
 * Pure scoring, confidence, and ranking functions for Taste Circle.
 *
 * Invariants:
 * - Pure functions only, zero database dependencies, zero app imports.
 * - Verdicts: smallint 1 to 6 (1: Skip .. 6: GOAT).
 * - Agreement per shared title: (5 - |a - b|) points out of 5.
 * - Match%: round(100 * sum(points) / (5 * n)), rounding half up.
 * - Ranking: Bayesian smoothed score (sum(points)/5 + k * b) / (n + k).
 */

export type ConfidenceBand = "early_read" | "solid" | "very_solid";

export const DEFAULT_MIN_SHARED = 5;
export const DEFAULT_MIN_TYPE_SHARED = 3;
export const DEFAULT_MIN_MATCH_PERCENT = 70;
export const DEFAULT_GATE_RATINGS = 5;
export const DEFAULT_GOAL_RATINGS = 10;
export const DEFAULT_CACHE_MINUTES = 15;
export const DEFAULT_BASELINE_PERCENT = 65;
export const DEFAULT_RANKING_K = 5;

/**
 * Calculates agreement points between two users' verdicts on a single shared title.
 * Six verdict tiers (1..6), so points range from 0 to 5:
 * - 5: exact agreement (|a - b| = 0)
 * - 4: one tier apart (still "agree" on the compare page)
 * - 0: maximum disagreement (|a - b| = 5, Skip vs GOAT)
 */
/**
 * Compare page split: verdicts within one tier "agree", two or more tiers
 * apart "differ". Every shared title lands in exactly one list.
 */
export function isAgreement(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1;
}

export function pairPoints(a: number, b: number): number {
  return 5 - Math.abs(a - b);
}

/**
 * Calculates integer percentage match between two users from accumulated points
 * across n shared titles.
 *
 * Formula: round(100 * sum(points) / (5 * n)), rounding half up.
 * Returns null if sharedCount is below minShared (below minimum, no percentage exists).
 */
export function matchPercent(
  points: number,
  sharedCount: number,
  minShared: number = DEFAULT_MIN_SHARED
): number | null {
  if (sharedCount < minShared || sharedCount <= 0) {
    return null;
  }
  const maxPossiblePoints = 5 * sharedCount;
  return Math.round((100 * points) / maxPossiblePoints);
}

/**
 * Categorizes match reliability based strictly on number of shared rated titles:
 * - 5 to 9: "early_read"
 * - 10 to 24: "solid"
 * - 25 or more: "very_solid"
 * - Below minShared (5): null
 */
export function confidenceBand(
  sharedCount: number,
  minShared: number = DEFAULT_MIN_SHARED
): ConfidenceBand | null {
  if (sharedCount < minShared) {
    return null;
  }
  if (sharedCount <= 9) {
    return "early_read";
  }
  if (sharedCount <= 24) {
    return "solid";
  }
  return "very_solid";
}

/**
 * Internal Bayesian-smoothed ranking score used to order candidate matches.
 *
 * Formula:
 * ((sum(points) / 3) + k * b) / (n + k)
 * where:
 * - k: prior weight (default 5)
 * - b: baseline probability baselinePercent / 100 (default 0.65)
 *
 * Allows higher-volume solid correlations (e.g. 91% on 24 titles)
 * to rank above volatile low-volume ties (e.g. 100% on 5 titles).
 */
export function rankScore(
  points: number,
  sharedCount: number,
  k: number = DEFAULT_RANKING_K,
  baselinePercent: number = DEFAULT_BASELINE_PERCENT
): number {
  if (sharedCount <= 0) {
    return 0;
  }
  const b = baselinePercent / 100;
  const agreementEquivalent = points / 5;
  return (agreementEquivalent + k * b) / (sharedCount + k);
}

/**
 * Detects whether a user has a "low variety" rating pattern:
 * Defined as having AT LEAST 10 total ratings AND MORE THAN 80% of them
 * being a single verdict tier.
 * Exactly 80% is NOT tagged. Below 10 ratings is NOT tagged.
 *
 * Tag only: changes no score, cap, or ranking.
 */
export function isLowVariety(
  ratings: Record<number, number> | number[]
): boolean {
  let total = 0;
  let maxCount = 0;

  if (Array.isArray(ratings)) {
    total = ratings.length;
    if (total < 10) return false;

    const counts: Record<number, number> = {};
    for (const v of ratings) {
      counts[v] = (counts[v] || 0) + 1;
      if (counts[v] > maxCount) {
        maxCount = counts[v];
      }
    }
  } else {
    for (const count of Object.values(ratings)) {
      total += count;
      if (count > maxCount) {
        maxCount = count;
      }
    }
    if (total < 10) return false;
  }

  // Must be strictly MORE than 80% (exactly 80% is false)
  return maxCount > total * 0.8;
}

export interface MatchCandidate {
  userId: string;
  rankScore: number;
  sharedCount: number;
  lowVariety?: boolean;
}

/**
 * Deterministic tie-breaking comparator for Taste Circle matches.
 * Sort order:
 * 1. rankScore descending (highest smoothed score first)
 * 2. sharedCount descending (more shared data breaks rank tie)
 * 3. userId ascending (deterministic stable tie-breaker)
 *
 * Notice: lowVariety flag has zero effect on ordering.
 */
export function compareMatches(a: MatchCandidate, b: MatchCandidate): number {
  if (b.rankScore !== a.rankScore) {
    return b.rankScore - a.rankScore;
  }
  if (b.sharedCount !== a.sharedCount) {
    return b.sharedCount - a.sharedCount;
  }
  return a.userId.localeCompare(b.userId);
}
