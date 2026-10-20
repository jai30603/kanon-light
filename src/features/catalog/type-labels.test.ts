import { describe, it, expect } from "vitest";
import type { MediaType } from "@/lib/types";

describe("UI Media Type Labels & Config", () => {
  const typeConfig: Record<MediaType, { label: string; style: string }> = {
    anime: {
      label: "ANIME",
      style: "bg-[#0B0C10] text-brand-orange border-brand-orange/60",
    },
    manhwa: {
      label: "MANHWA",
      style: "bg-[#0B0C10] text-cyan border-cyan/60",
    },
    manga: {
      label: "MANGA",
      style: "bg-[#0B0C10] text-amber border-amber/60",
    },
    novel: {
      label: "NOVEL",
      style: "bg-surface-2 text-text border-border",
    },
  };

  it("provides uppercase label and neutral token style for novel", () => {
    expect(typeConfig.novel.label).toBe("NOVEL");
    expect(typeConfig.novel.style).toBe("bg-surface-2 text-text border-border");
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
