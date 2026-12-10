import { describe, it, expect } from "vitest";
import { parseProfileTab } from "./profile-tab";

describe("parseProfileTab", () => {
  it("opens a known tab, ignoring case and spaces", () => {
    expect(parseProfileTab("collections")).toBe("collections");
    expect(parseProfileTab(" Reviews ")).toBe("reviews");
    expect(parseProfileTab(["collections", "reviews"])).toBe("collections");
    expect(parseProfileTab("verdicts")).toBe("verdicts");
  });

  it("falls back to Library for anything else", () => {
    expect(parseProfileTab(undefined)).toBe("library");
    expect(parseProfileTab("")).toBe("library");
    expect(parseProfileTab("<script>")).toBe("library");
  });
});
