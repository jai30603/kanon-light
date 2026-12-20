import { describe, it, expect } from "vitest";
import type { ScheduleItem, SeasonTitle } from "./queries";
import {
  airingState,
  filterShows,
  formatKeyOf,
  formatWait,
  genresOf,
  groupWeek,
  pickSpotlight,
  topEntries,
  type ShowFilters,
} from "./week";

const base = (id: string, format = "TV") => ({
  title: {
    id,
    slug: id,
    title: id,
    type: "anime" as const,
    year: 2026,
    format,
    coverUrl: null,
  },
  episodes: null,
  popularity: null as number | null,
  genres: [] as string[],
  score: null as number | null,
  viewerStatus: null,
});

/** A show whose weekly slot is `at`, written in UTC. */
const airs = (
  id: string,
  at: Date,
  popularity: number | null = null
): ScheduleItem => ({
  ...base(id),
  popularity,
  slot: {
    dayOfWeek: at.getUTCDay(),
    timeLocal: at.toISOString().slice(11, 16),
    timeZone: "UTC",
  },
});

const show = (
  id: string,
  o: Partial<SeasonTitle>,
  format?: string
): SeasonTitle => ({
  ...base(id, format),
  airingStatus: "ongoing",
  slot: null,
  ...o,
});

// Built from local parts, so the tests pass in any time zone.
const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0);
const noon = at(9, 12);
const ids = (entries: { item: ScheduleItem }[]) =>
  entries.map((e) => e.item.title.id);

describe("groupWeek", () => {
  it("keeps shows that already aired today under today, in time order", () => {
    const days = groupWeek(
      [airs("evening", at(9, 20)), airs("morning", at(9, 8))],
      noon
    );
    expect(days).toHaveLength(7);
    expect(ids(days[0].entries)).toEqual(["morning", "evening"]);
    expect(days[0].entries[0].at.getTime()).toBe(at(9, 8).getTime());
  });

  it("puts every show on exactly one day", () => {
    const items = [9, 10, 11, 12, 13, 14, 15].map((d) =>
      airs(`d${d}`, at(d, 0))
    );
    expect(groupWeek(items, noon).map((d) => ids(d.entries))).toEqual(
      items.map((i) => [i.title.id])
    );
  });
});

describe("topEntries", () => {
  it("picks the most popular shows but keeps time order", () => {
    const [today] = groupWeek(
      [
        airs("a", at(9, 1), 50),
        airs("b", at(9, 2)),
        airs("c", at(9, 3), 2),
        airs("d", at(9, 4), 900),
      ],
      noon
    );
    expect(ids(topEntries(today.entries, 2))).toEqual(["a", "c"]);
    expect(topEntries(today.entries, 4)).toHaveLength(4);
  });
});

describe("pickSpotlight", () => {
  it("takes the most popular show of the next 24 hours", () => {
    const items = [
      airs("soon", at(9, 13), 300),
      airs("big", at(10, 9), 4),
      airs("aired", at(9, 11), 1),
      airs("far", at(12, 9), 2),
    ];
    expect(pickSpotlight(items, noon)?.item.title.id).toBe("big");
  });

  it("ignores shows without a known time", () => {
    const item = airs("tba", at(9, 20), 1);
    item.slot.timeLocal = null;
    expect(pickSpotlight([item], noon)).toBeNull();
  });
});

describe("airing labels", () => {
  it("formats the wait", () => {
    expect(formatWait(30_000)).toBe("less than a minute");
    expect(formatWait(14 * 60_000)).toBe("14 min");
    expect(formatWait(60 * 60_000)).toBe("1 h");
    expect(formatWait(134 * 60_000)).toBe("2 h 14 min");
  });

  it("tells aired, airing now, soon and later apart", () => {
    expect(airingState(at(9, 11), noon)).toBe("aired");
    expect(airingState(noon, noon)).toBe("now");
    expect(airingState(at(9, 15), noon)).toBe("soon");
    expect(airingState(at(10, 11), noon)).toBe("later");
  });
});

describe("season filters", () => {
  const shows = [
    show("Bleach", { popularity: 2, genres: ["Action"], score: 7 }),
    show("Apothecary", { popularity: 1, genres: ["Drama", "Mystery"] }),
    show("Clannad", { genres: ["Drama"], score: 9 }, "Movie"),
  ];
  const all: ShowFilters = {
    query: "",
    format: "all",
    genre: "",
    sort: "popular",
  };
  const names = (f: Partial<ShowFilters>) =>
    filterShows(shows, { ...all, ...f }).map((s) => s.title.title);

  it("sorts by popularity, score or name", () => {
    expect(names({})).toEqual(["Apothecary", "Bleach", "Clannad"]);
    expect(names({ sort: "score" })).toEqual([
      "Clannad",
      "Bleach",
      "Apothecary",
    ]);
    expect(names({ sort: "name" })).toEqual([
      "Apothecary",
      "Bleach",
      "Clannad",
    ]);
  });

  it("combines search, format and genre", () => {
    expect(names({ query: " BLEA " })).toEqual(["Bleach"]);
    expect(names({ genre: "Drama", format: "tv" })).toEqual(["Apothecary"]);
    expect(names({ genre: "Action", format: "movie" })).toEqual([]);
  });

  it("groups source formats and ranks genres by how common they are", () => {
    expect(
      ["TV", "ONA", "OVA", "TV Special", "Movie", null].map(formatKeyOf)
    ).toEqual(["tv", "web", "special", "special", "movie", null]);
    expect(genresOf(shows)).toEqual(["Drama", "Action", "Mystery"]);
  });
});
