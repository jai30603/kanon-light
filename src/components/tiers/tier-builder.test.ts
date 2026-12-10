import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/tiers/actions", () => ({
  saveTierListAction: vi.fn(),
}));

import { moveWithinTier } from "./tier-builder";

type Item = Parameters<typeof moveWithinTier>[0][number];

function item(id: string, tierKey: string): Item {
  return {
    tierKey,
    title: {
      id,
      slug: id,
      title: id,
      type: "anime",
      year: null,
      coverImageUrl: null,
    },
  } as Item;
}

describe("moveWithinTier", () => {
  it("swaps with the nearest item in the same tier, skipping other tiers", () => {
    const items = [item("a", "S"), item("b", "A"), item("c", "S")];
    const moved = moveWithinTier(items, "c", -1);
    expect(moved.map((i) => i.title.id)).toEqual(["c", "b", "a"]);
  });

  it("leaves the list unchanged at a tier edge or for an unknown id", () => {
    const items = [item("a", "S"), item("b", "A")];
    expect(moveWithinTier(items, "a", -1)).toBe(items);
    expect(moveWithinTier(items, "a", 1)).toBe(items);
    expect(moveWithinTier(items, "zz", 1)).toBe(items);
  });
});
