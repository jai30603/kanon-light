import { describe, expect, it } from "vitest";
import { normalizeLibraryProgress, progressTotal } from "./progress";

describe("progressTotal", () => {
  it("uses episodes for anime and chapters for everything else", () => {
    expect(progressTotal({ type: "anime", episodes: 25, chapters: 9 })).toBe(
      25
    );
    expect(progressTotal({ type: "manga", episodes: 25, chapters: 139 })).toBe(
      139
    );
    expect(progressTotal({ type: "anime", episodes: 0 })).toBeNull();
    expect(progressTotal({ type: "manhwa", chapters: null })).toBeNull();
  });
});

describe("normalizeLibraryProgress", () => {
  it("fills the count when a title with a known total is completed", () => {
    expect(
      normalizeLibraryProgress({ status: "completed", progress: 6, total: 25 })
    ).toBe(25);
    expect(
      normalizeLibraryProgress({
        status: "completed",
        progress: null,
        total: 25,
      })
    ).toBe(25);
  });

  it("clamps progress to 0..total and keeps unknown progress unknown", () => {
    expect(
      normalizeLibraryProgress({ status: "watching", progress: 30, total: 25 })
    ).toBe(25);
    expect(
      normalizeLibraryProgress({ status: "watching", progress: -2, total: 25 })
    ).toBe(0);
    expect(
      normalizeLibraryProgress({
        status: "watching",
        progress: 400,
        total: null,
      })
    ).toBe(400);
    expect(
      normalizeLibraryProgress({ status: "plan_to", progress: null, total: 25 })
    ).toBeNull();
    expect(
      normalizeLibraryProgress({
        status: "completed",
        progress: 3,
        total: null,
      })
    ).toBe(3);
  });
});
