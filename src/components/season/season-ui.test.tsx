import { describe, it, expect } from "vitest";
import { episodeWindow } from "./episode-tracker";

describe("episodeWindow", () => {
  it("shows every episode of a short series", () => {
    expect(episodeWindow(12, 3, 5)).toEqual({ from: 1, to: 12 });
  });
  it("shows a 24-episode window around progress for long series", () => {
    expect(episodeWindow(1100, 500, 0)).toEqual({ from: 489, to: 512 });
    expect(episodeWindow(1100, 2, 0)).toEqual({ from: 1, to: 24 });
    expect(episodeWindow(1100, 1099, 0)).toEqual({ from: 1077, to: 1100 });
  });
  it("grows with activity when the total is unknown", () => {
    expect(episodeWindow(null, 0, 0)).toEqual({ from: 1, to: 12 });
    expect(episodeWindow(null, 15, 3)).toEqual({ from: 1, to: 16 });
  });
});

describe("episode card helpers", () => {
  const stat = (
    episode: number,
    o: Partial<{
      checkins: number;
      comments: number;
      viewerChecked: boolean;
    }> = {}
  ) => ({
    episode,
    checkins: 0,
    comments: 0,
    viewerChecked: false,
    ...o,
  });

  it("counts watched episodes from progress or the last check-in", async () => {
    const { watchedUpTo } = await import("./episode-tracker");
    expect(watchedUpTo(null, [])).toBe(0);
    expect(watchedUpTo(3, [stat(5, { viewerChecked: true })])).toBe(5);
    expect(watchedUpTo(8, [stat(5, { viewerChecked: true })])).toBe(8);
  });

  it("picks the most discussed and most watched episodes, ignoring zeros", async () => {
    const { topEpisode } = await import("./episode-tracker");
    const stats = [
      stat(1, { checkins: 9 }),
      stat(4, { comments: 3 }),
      stat(7, { comments: 3, checkins: 2 }),
    ];
    expect(topEpisode(stats, "comments")?.episode).toBe(4);
    expect(topEpisode(stats, "checkins")?.episode).toBe(1);
    expect(topEpisode([stat(2)], "comments")).toBeNull();
  });
});
