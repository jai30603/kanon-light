import { describe, it, expect } from "vitest";
import { episodeWindow } from "./episode-tracker";
import { groupByLocalDay } from "./airing-schedule";
import type { ScheduleItem } from "@/features/season/queries";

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

describe("groupByLocalDay", () => {
  it("buckets the next airing of each slot into seven days", () => {
    const item = (id: string, dayOfWeek: number): ScheduleItem => ({
      title: {
        id,
        slug: id,
        title: id,
        type: "anime",
        year: null,
        format: null,
        coverUrl: null,
      },
      episodes: null,
      viewerStatus: null,
      slot: { dayOfWeek, timeLocal: "12:00", timeZone: "UTC" },
    });
    const days = groupByLocalDay(
      [item("a", 0), item("b", 3)],
      new Date("2026-12-09T00:00:00Z")
    );
    expect(days).toHaveLength(7);
    expect(
      days
        .flatMap((d) => d.entries)
        .map((e) => e.item.title.id)
        .sort()
    ).toEqual(["a", "b"]);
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
