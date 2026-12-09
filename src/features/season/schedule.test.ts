import { describe, it, expect } from "vitest";
import {
  nextAiring,
  parseSeason,
  seasonOf,
  shiftSeason,
  zoneOffsetMinutes,
} from "./schedule";

describe("season helpers", () => {
  it("maps months to seasons and shifts across years", () => {
    expect(seasonOf(new Date("2026-12-09T00:00:00Z"))).toEqual({
      season: "fall",
      year: 2026,
    });
    expect(seasonOf(new Date("2027-01-01T00:00:00Z"))).toEqual({
      season: "winter",
      year: 2027,
    });
    expect(shiftSeason({ season: "fall", year: 2026 }, 1)).toEqual({
      season: "winter",
      year: 2027,
    });
    expect(shiftSeason({ season: "winter", year: 2027 }, -1)).toEqual({
      season: "fall",
      year: 2026,
    });
  });

  it("parses season params and falls back on junk", () => {
    const fb = { season: "fall" as const, year: 2026 };
    expect(parseSeason("Spring", "2025", fb)).toEqual({
      season: "spring",
      year: 2025,
    });
    expect(parseSeason("autumn", "2025", fb)).toEqual(fb);
    expect(parseSeason("spring", "20x5", fb)).toEqual(fb);
  });
});

describe("airing time", () => {
  it("knows Tokyo is UTC+9", () => {
    expect(
      zoneOffsetMinutes("Asia/Tokyo", new Date("2026-12-09T00:00:00Z"))
    ).toBe(540);
  });

  it("finds the next weekly slot in the source time zone", () => {
    // Wed 2026-12-09 00:00 UTC = Wed 09:00 JST. Saturday 01:00 JST = Fri 16:00 UTC.
    const next = nextAiring(
      { dayOfWeek: 6, timeLocal: "01:00", timeZone: "Asia/Tokyo" },
      new Date("2026-12-09T00:00:00Z")
    );
    expect(next.toISOString()).toBe("2026-12-11T16:00:00.000Z");
  });

  it("rolls to next week once today's slot has passed", () => {
    // Wed 09:00 JST; slot Wed 08:00 JST already aired.
    const next = nextAiring(
      { dayOfWeek: 3, timeLocal: "08:00", timeZone: "Asia/Tokyo" },
      new Date("2026-12-09T00:00:00Z")
    );
    expect(next.toISOString()).toBe("2026-12-15T23:00:00.000Z");
  });
});
