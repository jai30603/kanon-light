import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TitleCard, TitlePosterFrame } from "./title-card";
import { GeneratedCover } from "./generated-cover";
import type { Title } from "@/lib/types";

const { reducedMotionState } = vi.hoisted(() => ({
  reducedMotionState: { enabled: false },
}));

vi.mock("@/components/motion/use-reduced-motion", () => ({
  usePrefersReducedMotion: () => reducedMotionState.enabled,
}));

vi.mock("motion/react", () => ({
  motion: {
    div: ({
      whileHover,
      children,
      ...rest
    }: React.HTMLAttributes<HTMLDivElement> & { whileHover?: unknown }) => (
      <div data-while-hover={whileHover ? "active" : "disabled"} {...rest}>
        {children}
      </div>
    ),
  },
}));

const sampleTitle: Title = {
  id: "title-1",
  slug: "fullmetal-alchemist-brotherhood",
  title: "Fullmetal Alchemist",
  nativeTitle: "鋼の錬金術師",
  type: "anime",
  year: 2009,
  format: "TV",
  status: "completed",
  episodes: 64,
  episodesOrChapters: "64 eps",
  studiosOrAuthors: ["Bones"],
  synopsis: "Two brothers search for the Philosopher's Stone.",
  genres: ["Action", "Adventure"],
  score: 9.2,
  rank: 1,
  popularity: 1,
  coverGradient: "",
  backdropGradient: "",
  coverImageUrl: null,
  verdictDistribution: { 1: 1, 2: 0, 3: 2, 4: 10, 5: 35, 6: 15 },
  totalReviews: 63,
  totalTracking: 1200,
};

describe("TitleCard & GeneratedCover SSR Tests", () => {
  beforeEach(() => {
    reducedMotionState.enabled = false;
  });

  it("renders image with same 2:3 poster frame when coverImageUrl is present", () => {
    const html = renderToStaticMarkup(
      <TitleCard
        title={{
          ...sampleTitle,
          coverImageUrl: "https://cdn.example.com/fma.jpg",
        }}
      />
    );

    expect(html).toContain("<img");
    expect(html).toContain('src="https://cdn.example.com/fma.jpg"');
    expect(html).toContain('alt="Fullmetal Alchemist"');
    expect(html).toContain("aspect-[2/3]");
    expect(html).toContain("overflow-hidden");
  });

  it("renders no-image initials fallback with year, type, and token-only styles", () => {
    const html = renderToStaticMarkup(<TitleCard title={sampleTitle} />);

    expect(html).not.toContain("<img");
    expect(html).toContain("FA");
    expect(html).toContain("2009");
    expect(html).toContain("ANIME");
    expect(html).toContain("Fullmetal Alchemist");
    expect(html).toContain("aspect-[2/3]");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("respects usePrefersReducedMotion on TitleCard hover path", () => {
    reducedMotionState.enabled = false;
    const activeHtml = renderToStaticMarkup(<TitleCard title={sampleTitle} />);
    expect(activeHtml).toContain('data-while-hover="active"');

    reducedMotionState.enabled = true;
    const reducedHtml = renderToStaticMarkup(<TitleCard title={sampleTitle} />);
    expect(reducedHtml).toContain('data-while-hover="disabled"');
  });

  it("falls back to initials frame when image error state is triggered", () => {
    const html = renderToStaticMarkup(
      <GeneratedCover
        id={sampleTitle.id}
        title={sampleTitle.title}
        type={sampleTitle.type}
        year={sampleTitle.year}
        format={sampleTitle.format}
        coverUrl="https://cdn.example.com/broken.jpg"
        initialImageError={true}
      />
    );

    expect(html).not.toContain("<img");
    expect(html).toContain("FA");
    expect(html).toContain("2009");
    expect(html).toContain("ANIME");
    expect(html).toContain("Fullmetal Alchemist");
  });

  it("includes focus-visible ring classes on card links and uses accent-fg", () => {
    const html = renderToStaticMarkup(<TitleCard title={sampleTitle} />);

    expect(html).toContain("focus-visible:ring-ring");
    expect(html).toContain("focus-visible:ring-2");
    expect(html).toContain("group-hover:text-accent-fg");
    expect(html).not.toContain("text-" + "primary");
  });

  it("renders TitleCard and TitlePosterFrame with no nested <a> anchors", () => {
    const cardHtml = renderToStaticMarkup(<TitleCard title={sampleTitle} />);
    const frameHtml = renderToStaticMarkup(
      <TitlePosterFrame
        id={sampleTitle.id}
        title={sampleTitle.title}
        type={sampleTitle.type}
        href={`/title/${sampleTitle.slug}`}
      />
    );

    for (const html of [cardHtml, frameHtml]) {
      const anchorMatches = html.match(/<\/?a\b/g) ?? [];
      let depth = 0;
      for (const tag of anchorMatches) {
        if (tag === "<a") {
          depth++;
          expect(depth).toBeLessThanOrEqual(1);
        } else {
          depth--;
        }
      }
      expect(depth).toBe(0);
    }
  });
});
