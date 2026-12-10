import { describe, it, expect } from "vitest";
import { timeLeftLabel } from "./time-left";
import { visibleSpaces } from "@/components/kanongram/kanongram-spaces";
import { moodMeta } from "@/features/vibe/moods";

describe("arena and kanongram helpers", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");

  it("labels time left on a poll", () => {
    expect(timeLeftLabel("2026-12-10T12:20:00Z", now)).toBe("20m left");
    expect(timeLeftLabel("2026-12-11T05:00:00Z", now)).toBe("17h left");
    expect(timeLeftLabel("2026-12-14T12:00:00Z", now)).toBe("4d left");
    expect(timeLeftLabel("2026-12-10T11:00:00Z", now)).toBe("Ended");
  });

  it("shows the spaces bar only when at least one space is on", () => {
    expect(visibleSpaces({})).toEqual([]);
    expect(visibleSpaces({ clubs: true })).toEqual(["feed", "clubs"]);
    expect(visibleSpaces({ arena: true, vibe: true, clubs: true })).toEqual([
      "feed",
      "arena",
      "vibe",
      "clubs",
    ]);
  });

  it("falls back to a calm mood for unknown keys", () => {
    expect(moodMeta("hyped").label).toBe("Hyped");
    expect(moodMeta("nope").key).toBe("chilling");
  });
});
