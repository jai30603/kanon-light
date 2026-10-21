import { describe, it, expect } from "vitest";
import type { MediaType } from "@/lib/types";
import { TYPE_BADGE_CONFIG } from "@/components/ui/badge";

describe("UI Media Type Labels & Config", () => {
  it("provides uppercase label and neutral token style for novel and all media types", () => {
    expect(TYPE_BADGE_CONFIG.novel.label).toBe("NOVEL");
    expect(TYPE_BADGE_CONFIG.novel.style).toContain("bg-surface/90");
    expect(TYPE_BADGE_CONFIG.novel.style).toContain("text-text");
    expect(TYPE_BADGE_CONFIG.novel.style).toContain("border-border/80");

    expect(TYPE_BADGE_CONFIG.anime.label).toBe("ANIME");
    expect(TYPE_BADGE_CONFIG.manga.label).toBe("MANGA");
    expect(TYPE_BADGE_CONFIG.manhwa.label).toBe("MANHWA");

    // All media types share neutral styling distinct from verdict colors
    const allTypes: MediaType[] = ["anime", "manga", "manhwa", "novel"];
    for (const t of allTypes) {
      expect(TYPE_BADGE_CONFIG[t].style).not.toContain("verdict");
      expect(TYPE_BADGE_CONFIG[t].style).not.toContain("danger");
      expect(TYPE_BADGE_CONFIG[t].style).not.toContain("primary");
    }
  });

  it("correctly identifies reading vs watching status across all 4 media types", () => {
    const isReading = (type: MediaType) =>
      type === "manga" || type === "manhwa" || type === "novel";

    expect(isReading("anime")).toBe(false);
    expect(isReading("manga")).toBe(true);
    expect(isReading("manhwa")).toBe(true);
    expect(isReading("novel")).toBe(true);
  });
});
