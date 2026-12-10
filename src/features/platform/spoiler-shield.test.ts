import { describe, it, expect } from "vitest";
import { applySpoilerShield } from "./spoiler-shield";

const reviews = [
  { id: "a", isSpoiler: false, userId: "x" },
  { id: "b", isSpoiler: true, userId: "x" },
  { id: "c", isSpoiler: true, userId: "me" },
  { id: "d", isSpoiler: true, userId: "y" },
];

describe("spoiler shield", () => {
  it("hides other people's spoiler reviews until the viewer finishes the title", () => {
    const r = applySpoilerShield(reviews, {
      shieldOn: true,
      viewerId: "me",
      viewerStatus: "watching",
      keepId: "d",
    });
    expect(r.visible.map((x) => x.id)).toEqual(["a", "c", "d"]);
    expect(r.hiddenCount).toBe(1);
  });

  it("does nothing when off, for guests or after completing", () => {
    for (const o of [
      { shieldOn: false, viewerId: "me", viewerStatus: null },
      { shieldOn: true, viewerId: null, viewerStatus: null },
      { shieldOn: true, viewerId: "me", viewerStatus: "completed" },
    ]) {
      expect(applySpoilerShield(reviews, o).hiddenCount).toBe(0);
    }
  });
});
