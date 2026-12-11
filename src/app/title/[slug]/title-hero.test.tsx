import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Title } from "@/lib/types";
import { getHeroFacts, getTitleBreadcrumb } from "./hero-facts";
import {
  HeroActionPills,
  HeroMetaLine,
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

  it("renders Watch trailer, Add to collection and Share as 44px round buttons", () => {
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

  it("keeps library status first and the favourite toggle before the icon buttons", () => {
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
    expect(html.indexOf("Watch trailer")).toBeLessThan(
      html.indexOf("FAVOURITE")
    );
    expect(html.indexOf("FAVOURITE")).toBeLessThan(
      html.indexOf("Add to collection")
    );
  });
});

describe("title page hero wiring", () => {
  const actions = readFileSync(
    join(__dirname, "title-hero-actions.tsx"),
    "utf8"
  );
  const hero = readFileSync(join(__dirname, "title-hero.tsx"), "utf8");
  const page = readFileSync(join(__dirname, "page.tsx"), "utf8");

  it("keeps the trailer, collection, favourite, share and library behaviour", () => {
    expect(hero).toContain(
      "<TitleBreadcrumb items={getTitleBreadcrumb(title)} />"
    );
    expect(hero).toContain("<HeroMetaLine");
    expect(hero).toContain("meta={meta}");
    expect(actions).toContain("hasTrailer={Boolean(title.trailerYoutubeId)}");
    expect(actions).toContain(
      "onWatchTrailer={() => setShowTrailerModal(true)}"
    );
    expect(actions).toMatch(
      /onAddToCollection=\{\(\) => \{\s*requireAuth\(\(\) => \{\s*setShowCollectionDialog\(true\);/
    );
    expect(actions).toContain("onShare={() => setShowShareDialog(true)}");
    expect(actions).toContain("onClick={handleToggleFavorite}");
    expect(actions).toContain("<StatusSelect");
    expect(actions).toContain("<AddToCollectionDialog");
    expect(actions).toContain("<ShareVerdictDialog");
    expect(actions).toContain("open={showTrailerModal}");
  });

  it("drops the autoplaying background trailer from the hero", () => {
    expect(hero).not.toContain("<iframe");
    expect(actions.match(/<iframe/g)).toHaveLength(1);
    expect(actions).toContain("{showTrailerModal && (");
  });

  it("shows episodes only for released anime and hides the score for upcoming titles", () => {
    expect(page).toMatch(
      /platformFeatures\.checkins && title\.type === "anime" && !isUpcoming/
    );
    expect(hero).toContain(
      "{meta.isReleased && <KanonScoreBadge counts={counts} />}"
    );
    expect(page).toContain("canRate={!isUpcoming}");
  });

  it("is a server page with small client islands", () => {
    expect(page).not.toContain('"use client"');
    expect(hero).not.toContain('"use client"');
    expect(actions.startsWith('"use client"')).toBe(true);
  });
});

describe("title hero meta line", () => {
  it("lists format, season, length and studio for anime", async () => {
    const { getHeroMeta } = await import("./hero-facts");
    const meta = getHeroMeta(
      makeTitle({
        format: "TV",
        season: "Spring 2013",
        episodes: 25,
        durationMinutes: 24,
        studios: ["Wit Studio"],
        rawStatus: "finished",
      })
    );
    expect(meta.items).toEqual([
      "TV",
      "Spring 2013",
      "25 eps · 24 min/ep",
      "Wit Studio",
    ]);
    expect(meta.status).toBe("Finished");
    expect(meta.isReleased).toBe(true);
  });

  it("credits up to two authors for print titles and marks upcoming ones", async () => {
    const { getHeroMeta } = await import("./hero-facts");
    const meta = getHeroMeta(
      makeTitle({
        type: "manga",
        format: "Manga",
        year: 1989,
        chapters: 380,
        studiosOrAuthors: ["Miura", "Studio Gaga", "Mori"],
        rawStatus: "upcoming",
      })
    );
    expect(meta.items).toEqual([
      "Manga",
      "1989",
      "380 ch",
      "Miura, Studio Gaga +1",
    ]);
    expect(meta.isReleased).toBe(false);
  });
});

describe("title hero rate link and meta line markup", () => {
  it("adds a Rate it link to the verdict panel only when given", () => {
    const noop = vi.fn();
    const withRate = renderToStaticMarkup(
      <HeroActionPills
        hasTrailer={false}
        onWatchTrailer={noop}
        onAddToCollection={noop}
        onShare={noop}
        rateHref="#verdict"
      />
    );
    expect(withRate).toContain('href="#verdict"');
    expect(withRate).toContain("Rate it");
    const without = renderToStaticMarkup(
      <HeroActionPills
        hasTrailer={false}
        onWatchTrailer={noop}
        onAddToCollection={noop}
        onShare={noop}
      />
    );
    expect(without).not.toContain("Rate it");
  });

  it("renders the facts with separators and the status, and nothing when empty", () => {
    const html = renderToStaticMarkup(
      <HeroMetaLine
        meta={{ items: ["TV", "2013"], status: "Finished", isReleased: true }}
      />
    );
    expect(html).toContain("TV");
    expect(html).toContain("2013");
    expect(html).toContain("data-status");
    expect(html).toContain("Finished");
    expect(
      renderToStaticMarkup(
        <HeroMetaLine meta={{ items: [], status: null, isReleased: false }} />
      )
    ).toBe("");
  });
});

describe("cleanFormat", () => {
  it("drops a trailing count in brackets", async () => {
    const { cleanFormat } = await import("./hero-facts");
    expect(cleanFormat("TV (25 eps)")).toBe("TV");
    expect(cleanFormat("Light Novel (330 ch)")).toBe("Light Novel");
    expect(cleanFormat("Movie")).toBe("Movie");
    expect(cleanFormat(null)).toBe("");
  });
});

describe("hero meta length", () => {
  it("skips a length that is really a status word", async () => {
    const { getHeroMeta } = await import("./hero-facts");
    const meta = getHeroMeta(
      makeTitle({
        type: "manga",
        format: "Manga",
        episodesOrChapters: "Ongoing",
        rawStatus: "ongoing",
      })
    );
    expect(meta.items).toEqual(["Manga", "2024"]);
    expect(meta.status).toBe("Ongoing");
  });
});

describe("title hero links", () => {
  it("opens the type, genre and studio pages", async () => {
    const { genreSlug } = await import("./title-hero");
    expect(genreSlug("Slice of Life")).toBe("slice-of-life");
    expect(genreSlug("Sci-Fi")).toBe("sci-fi");
    const fs = await import("node:fs");
    const hero = fs.readFileSync("src/app/title/[slug]/title-hero.tsx", "utf8");
    expect(hero).toContain("href={`/browse?type=${title.type}`}");
    expect(hero).toContain("href={`/browse?genre=${genreSlug(g)}`}");
    expect(hero).toContain("`/studio/${s.slug}`");
  });

  it("links a meta item when a link is given", async () => {
    const { renderToString } = await import("react-dom/server");
    const { HeroMetaLine } = await import("./title-hero-parts");
    const html = renderToString(
      <HeroMetaLine
        meta={{
          items: ["TV", "Wit Studio"],
          status: "Finished",
          isReleased: true,
        }}
        links={{ "Wit Studio": "/studio/wit-studio" }}
      />
    );
    expect(html).toContain('href="/studio/wit-studio"');
    expect(html).not.toContain('href="TV"');
  });
});
