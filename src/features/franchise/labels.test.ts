import { describe, expect, it } from "vitest";
import { groupByType, relationLabel } from "./labels";

describe("relationLabel", () => {
  it("flips links the other title stored", () => {
    expect(relationLabel("Sequel", false)).toBe("Sequel");
    expect(relationLabel("Sequel", true)).toBe("Prequel");
    expect(relationLabel("Parent Story", true)).toBe("Side Story");
    expect(relationLabel("Adaptation", true)).toBe("Adaptation");
  });
});

describe("groupByType", () => {
  it("groups by type in first-seen order and keeps item order", () => {
    const e = (id: string, type: string) => ({ id, title: { type } });
    const groups = groupByType([
      e("a1", "anime"),
      e("m1", "manga"),
      e("a2", "anime"),
      e("n1", "novel"),
    ]);
    expect(groups.map((g) => [g.heading, g.items.map((i) => i.id)])).toEqual([
      ["Anime", ["a1", "a2"]],
      ["Manga", ["m1"]],
      ["Novels", ["n1"]],
    ]);
  });
});
