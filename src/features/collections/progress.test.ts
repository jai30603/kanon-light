import { describe, it, expect } from "vitest";
import { computeCollectionProgress } from "./progress";

describe("computeCollectionProgress", () => {
  it("counts completed titles that are in the collection", () => {
    expect(computeCollectionProgress(["a", "b", "c"], ["a", "c", "z"])).toEqual(
      { seen: 2, total: 3, percent: 67 }
    );
  });

  it("counts duplicates once and handles an empty collection", () => {
    expect(computeCollectionProgress(["a", "a"], ["a", "a"])).toEqual({
      seen: 1,
      total: 1,
      percent: 100,
    });
    expect(computeCollectionProgress([], ["a"])).toEqual({
      seen: 0,
      total: 0,
      percent: 0,
    });
  });
});
