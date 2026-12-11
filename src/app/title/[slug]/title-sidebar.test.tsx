import { describe, expect, it } from "vitest";
import type { Title } from "@/lib/types";
import { getDetailRows, getWatchLinks } from "./title-sidebar";

function t(o: Partial<Title>): Title {
  return {
    id: "t",
    slug: "s",
    type: "anime",
    title: "Some Title",
    nativeTitle: "",
    year: 2020,
    format: "TV (12 eps)",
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
    ...o,
  };
}

describe("title sidebar", () => {
  it("lists official links first, then a search link per type", () => {
    const anime = getWatchLinks(
      t({
        streamingLinks: [
          { id: "1", platformName: "Netflix", url: "https://netflix.com/x" },
        ] as Title["streamingLinks"],
      })
    );
    expect(anime.map((l) => l.name)).toEqual(["Netflix", "Crunchyroll"]);
    expect(anime[0].official).toBe(true);
    expect(getWatchLinks(t({ type: "novel" }))[0].name).toBe("Novel Updates");
    expect(getWatchLinks(t({ type: "manhwa" }))[0].name).toBe("MangaDex");
  });

  it("drops unsafe official links", () => {
    const links = getWatchLinks(
      t({
        streamingLinks: [
          { id: "1", platformName: "Bad", url: "javascript:alert(1)" },
        ] as Title["streamingLinks"],
      })
    );
    expect(links.map((l) => l.name)).toEqual(["Crunchyroll"]);
  });

  it("shows only rows with data, with a clean format and print labels", () => {
    const rows = getDetailRows(
      t({
        type: "manga",
        format: "Manga (300 ch)",
        chapters: 300,
        studiosOrAuthors: ["A", "B"],
      }),
      []
    );
    expect(rows.map((r) => r.label)).toEqual([
      "Format",
      "Chapters",
      "Published",
      "Authors",
    ]);
    expect(rows[0].value).toBe("Manga");
  });
});
