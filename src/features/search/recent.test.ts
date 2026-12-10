import { describe, it, expect } from "vitest";
import {
  MAX_RECENT_SEARCHES,
  addRecentSearch,
  parseRecentSearches,
} from "./recent";

describe("recent searches", () => {
  it("puts the newest first and dedupes ignoring case", () => {
    expect(addRecentSearch(["naruto", "Bleach"], " bleach ")).toEqual([
      "bleach",
      "naruto",
    ]);
  });

  it("ignores queries under 2 characters and caps the list", () => {
    expect(addRecentSearch(["a1"], " x ")).toEqual(["a1"]);
    let list: string[] = [];
    for (let i = 0; i < 10; i++) list = addRecentSearch(list, `q${i}`);
    expect(list).toHaveLength(MAX_RECENT_SEARCHES);
    expect(list[0]).toBe("q9");
  });

  it("treats malformed storage as empty", () => {
    expect(parseRecentSearches(null)).toEqual([]);
    expect(parseRecentSearches("{bad")).toEqual([]);
    expect(parseRecentSearches('{"a":1}')).toEqual([]);
    expect(parseRecentSearches('["ok", 3, "x", "fine"]')).toEqual([
      "ok",
      "fine",
    ]);
  });
});
