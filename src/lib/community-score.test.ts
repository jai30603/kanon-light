import { describe, expect, it } from "vitest";
import {
  MIN_SCORE_RATINGS,
  calculateVerdictScore,
  communityScore,
} from "@/lib/verdict-config";

describe("communityScore", () => {
  it("returns null below the minimum number of ratings", () => {
    expect(MIN_SCORE_RATINGS).toBe(3);
    expect(communityScore({})).toBeNull();
    expect(communityScore({ 1: 1, 2: 1 })).toBeNull();
  });

  it("returns the verdict score rounded to one decimal from the minimum up", () => {
    const counts = { 1: 1, 3: 1, 6: 1 } as const;
    const expected = Math.round(calculateVerdictScore(counts) * 10) / 10;
    expect(communityScore(counts)).toBe(expected);
    expect(Number.isInteger(expected * 10)).toBe(true);
  });
});
