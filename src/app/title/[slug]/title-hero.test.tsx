import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Title } from "@/lib/types";
import { getHeroFacts, getTitleBreadcrumb } from "./hero-facts";
import {
  HeroActionPills,
  HeroFactTiles,
  TitleBreadcrumb,
} from "./title-hero-parts";

function makeTitle(overrides: Partial<Title> = {}): Title {
  return {
    id: "t1",
    slug: "test-title",
    type: "anime",
    title: "Test Title",
    nativeTitle: "",
    year: 2024,
    format: "TV",
    status: "completed",
    synopsis: "",
    genres: [],
    episodesOrChapters: "",
    studiosOrAuthors: [],
    score: 0,
    rank: 0,
    popularity: 0,
    coverGradient: "",
    backdropGradient: "",
    verdictDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    totalReviews: 0,
    totalTracking: 0,
    ...overrides,
  };
}

const labels = (title: Title) => getHeroFacts(title).map((f) => f.label);

describe("title hero fact tiles", () => {
  it("shows Status, Length and Studio when the data exists", () => {
    const facts = getHeroFacts(
      makeTitle({
        rawStatus: "finished",
        episodes: 24,
        durationMinutes: 23,
        studios: ["Bones", "MAPPA"],
      })
    );
    expect(facts).toEqual([
      { label: "Status", value: "Finished" },
      { label: "Length", value: "24 eps · 23 min/ep" },
      { label: "Studio", value: "Bones, MAPPA" },
    ]);
  });

  it("labels every catalog status value", () => {
    const value = (rawStatus: string) =>
      getHeroFacts(makeTitle({ rawStatus }))[0];
    expect(value("finished")).toEqual({ label: "Status", value: "Finished" });
    expect(value("ongoing")).toEqual({ label: "Status", value: "Ongoing" });
    expect(value("upcoming")).toEqual({ label: "Status", value: "Upcoming" });
    expect(value("hiatus")).toEqual({ label: "Status", value: "On hiatus" });
    expect(value("cancelled")).toEqual({ label: "Status", value: "Cancelled" });
  });

  it("omits Status when the catalog status is unknown or empty", () => {
    expect(labels(makeTitle({ rawStatus: "unknown" }))).not.toContain("Status");
    expect(labels(makeTitle({ rawStatus: "  " }))).not.toContain("Status");
  });

  it("falls back to the normalised status when there is no raw status", () => {
    expect(getHeroFacts(makeTitle({ status: "releasing" }))[0]).toEqual({
      label: "Status",
      value: "Releasing",
    });
  });

  it("omits Length when there are no episodes, chapters, volumes or duration", () => {
    expect(labels(makeTitle())).not.toContain("Length");
    expect(labels(makeTitle({ episodesOrChapters: "   " }))).not.toContain(
      "Length"
    );
  });

  it("uses the singular for one episode or volume", () => {
    expect(getHeroFacts(makeTitle({ episodes: 1 }))[1]).toEqual({
      label: "Length",
      value: "1 ep",
    });
    expect(getHeroFacts(makeTitle({ volumes: 1 }))[1]).toEqual({
      label: "Length",
      value: "1 vol",
    });
  });

  it("uses chapters, then volumes, then the free-text length", () => {
    const manga = { type: "manga" as const };
    expect(getHeroFacts(makeTitle({ ...manga, chapters: 139 }))[1]).toEqual({
      label: "Length",
      value: "139 ch",
    });
    expect(getHeroFacts(makeTitle({ ...manga, volumes: 12 }))[1]).toEqual({
      label: "Length",
      value: "12 vols",
    });
    expect(
      getHeroFacts(makeTitle({ ...manga, episodesOrChapters: "200 ch" }))[1]
    ).toEqual({ label: "Length", value: "200 ch" });
  });

  it("omits Studio when there are no studios, and for non-anime types", () => {
    expect(labels(makeTitle())).not.toContain("Studio");
    expect(labels(makeTitle({ studios: ["", "  "] }))).not.toContain("Studio");
    expect(
      labels(makeTitle({ type: "manga", studiosOrAuthors: ["An Author"] }))
    ).not.toContain("Studio");
    expect(labels(makeTitle({ studiosOrAuthors: ["Bones"] }))).toContain(
      "Studio"
    );
  });

  it("never returns a Source tile (no source-material data yet)", () => {
    const all = labels(
      makeTitle({ episodes: 12, studios: ["Bones"], rawStatus: "ongoing" })
    );
    expect(all).not.toContain("Source");
  });

  it("renders one tile per fact and nothing when there are no facts", () => {
    const html = renderToStaticMarkup(
      <HeroFactTiles
        facts={[
          { label: "Status", value: "Airing" },
          { label: "Length", value: "12 eps" },
        ]}
      />
    );
    expect(html).toContain('data-fact="Status"');
    expect(html).toContain('data-fact="Length"');
    expect(html).not.toContain('data-fact="Studio"');
    expect(html).toContain("<dt");
    expect(html).toContain("<dd");
    expect(renderToStaticMarkup(<HeroFactTiles facts={[]} />)).toBe("");
  });
});

describe("title hero breadcrumb", () => {
  it("links Browse and the type filter, and marks the title as the current page", () => {
    const items = getTitleBreadcrumb(makeTitle({ type: "manhwa" }));
    expect(items).toEqual([
      { label: "Browse", href: "/browse" },
      { label: "Manhwa", href: "/browse?type=manhwa" },
      { label: "Test Title" },
    ]);
    const html = renderToStaticMarkup(<TitleBreadcrumb items={items} />);
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('href="/browse"');
    expect(html).toContain('href="/browse?type=manhwa"');
    expect(html).toContain('aria-current="page"');
    expect(html.match(/<a /g)).toHaveLength(2);
  });
});

describe("title hero action pills", () => {
  const noop = vi.fn();

  it("renders Watch trailer, Add to collection and Share as 44px pills", () => {
    const html = renderToStaticMarkup(
      <HeroActionPills
        hasTrailer
        onWatchTrailer={noop}
        onAddToCollection={noop}
        onShare={noop}
      />
    );
    expect(html).toContain("Watch trailer");
    expect(html).toContain("Add to collection");
    expect(html).toContain("Share");
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html.match(/min-h-11/g)).toHaveLength(3);
    expect(html.match(/rounded-full/g)?.length).toBeGreaterThanOrEqual(3);
    expect(html.indexOf("Watch trailer")).toBeLessThan(
      html.indexOf("Add to collection")
    );
    expect(html.indexOf("Add to collection")).toBeLessThan(
      html.indexOf("Share")
    );
  });

  it("hides Watch trailer when there is no trailer", () => {
    const html = renderToStaticMarkup(
      <HeroActionPills
        hasTrailer={false}
        onWatchTrailer={noop}
        onAddToCollection={noop}
        onShare={noop}
      />
    );
    expect(html).not.toContain("Watch trailer");
    expect(html.match(/<button/g)).toHaveLength(2);
  });

  it("wires each pill to its own handler", () => {
    const onWatchTrailer = vi.fn();
    const onAddToCollection = vi.fn();
    const onShare = vi.fn();
    const buttons: Array<{ text: string; onClick: () => void }> = [];
    const collect = (node: React.ReactNode): void => {
      React.Children.forEach(node, (child) => {
        if (!React.isValidElement(child)) return;
        const props = child.props as {
          onClick?: () => void;
          children?: React.ReactNode;
        };
        if (props.onClick) {
          const text = renderToStaticMarkup(<>{props.children}</>).replace(
            /<[^>]+>/g,
            ""
          );
          buttons.push({ text, onClick: props.onClick });
          return;
        }
        collect(props.children);
      });
    };
    collect(
      HeroActionPills({
        hasTrailer: true,
        onWatchTrailer,
        onAddToCollection,
        onShare,
      })
    );
    const click = (label: string) => {
      const button = buttons.find((b) => b.text === label);
      expect(button, label).toBeDefined();
      button!.onClick();
    };

    click("Watch trailer");
    expect(onWatchTrailer).toHaveBeenCalledTimes(1);
    expect(onAddToCollection).not.toHaveBeenCalled();
    expect(onShare).not.toHaveBeenCalled();

    click("Add to collection");
    expect(onAddToCollection).toHaveBeenCalledTimes(1);
    expect(onShare).not.toHaveBeenCalled();

    click("Share");
    expect(onShare).toHaveBeenCalledTimes(1);
    expect(onWatchTrailer).toHaveBeenCalledTimes(1);
  });

  it("keeps library status first and the favourite toggle before Share", () => {
    const html = renderToStaticMarkup(
      <HeroActionPills
        hasTrailer
        onWatchTrailer={noop}
        onAddToCollection={noop}
        onShare={noop}
        leading={<span>LIBRARY</span>}
        favorite={<span>FAVOURITE</span>}
      />
    );
    expect(html.indexOf("LIBRARY")).toBeLessThan(html.indexOf("Watch trailer"));
    expect(html.indexOf("Add to collection")).toBeLessThan(
      html.indexOf("FAVOURITE")
    );
    expect(html.indexOf("FAVOURITE")).toBeLessThan(html.indexOf("Share"));
  });
});

describe("title page hero wiring", () => {
  const source = readFileSync(join(__dirname, "title-client.tsx"), "utf8");

  it("uses the hero parts and keeps the trailer, collection, favourite and share behaviour", () => {
    expect(source).toContain(
      "<TitleBreadcrumb items={getTitleBreadcrumb(title)} />"
    );
    expect(source).toContain("<HeroFactTiles facts={getHeroFacts(title)} />");
    expect(source).toContain("hasTrailer={Boolean(title.trailerYoutubeId)}");
    expect(source).toContain(
      "onWatchTrailer={() => setShowTrailerModal(true)}"
    );
    expect(source).toMatch(
      /onAddToCollection=\{\(\) => \{\s*requireAuth\(\(\) => \{\s*setShowCollectionDialog\(true\);/
    );
    expect(source).toContain("onShare={() => setShowShareDialog(true)}");
    expect(source).toContain("onClick={handleToggleFavorite}");
    expect(source).toContain("<StatusSelect");
    expect(source).toContain("<AddToCollectionDialog");
    expect(source).toContain("<ShareVerdictDialog");
    expect(source).toContain("open={showTrailerModal}");
  });

  it("drops the duplicated status, duration and episode chips from the hero", () => {
    const hero = source.slice(
      source.indexOf("{/* Backdrop & Cinematic Hero Header */}"),
      source.indexOf("{/* Main Content Layout */}")
    );
    expect(hero.length).toBeGreaterThan(0);
    expect(hero).not.toContain("{title.durationMinutes}m");
    expect(hero).not.toContain("{title.episodes} eps");
    expect(hero).not.toContain("{title.status}");
  });
});
