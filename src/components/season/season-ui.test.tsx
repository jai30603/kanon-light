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
