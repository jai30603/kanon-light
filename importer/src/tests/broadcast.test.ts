import { describe, it, expect } from "vitest";
import { parseBroadcast } from "../pipeline/normalize";

describe("parseBroadcast", () => {
  it("parses Jikan weekly slots", () => {
    expect(
      parseBroadcast({
        day: "Saturdays",
        time: "01:00",
        timezone: "Asia/Tokyo",
      })
    ).toEqual({ dayOfWeek: 6, timeLocal: "01:00", timezone: "Asia/Tokyo" });
    expect(
      parseBroadcast({ day: "Sundays", time: null, timezone: null })
    ).toEqual({
      dayOfWeek: 0,
      timeLocal: null,
      timezone: "Asia/Tokyo",
    });
  });

  it("rejects unknown days and bad times or zones", () => {
    expect(parseBroadcast({ day: "Unknown", time: "10:00" })).toBeNull();
    expect(parseBroadcast(null)).toBeNull();
    expect(
      parseBroadcast({
        day: "Mondays",
        time: "25:99",
        timezone: "Asia/Tokyo; DROP",
      })
    ).toEqual({ dayOfWeek: 1, timeLocal: null, timezone: "Asia/Tokyo" });
  });
});
