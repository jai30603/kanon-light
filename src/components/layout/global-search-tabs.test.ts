import { describe, it, expect } from "vitest";
import { getSearchTabs } from "./global-search";

describe("search dialog tabs", () => {
  it("shows only Titles while the switch is off", () => {
    expect(getSearchTabs(false, true)).toEqual(["titles"]);
    expect(getSearchTabs(false, false)).toEqual(["titles"]);
  });

  it("adds Collections for everyone and People for signed-in users", () => {
    expect(getSearchTabs(true, false)).toEqual(["titles", "collections"]);
    expect(getSearchTabs(true, true)).toEqual([
      "titles",
      "collections",
      "people",
    ]);
  });
});
