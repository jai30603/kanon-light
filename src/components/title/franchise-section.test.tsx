import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Title } from "@/lib/types";
import { FranchiseSection } from "./franchise-section";

function t(id: string, type: Title["type"], year: number): Title {
  return {
    id,
    slug: id,
    type,
    title: `Title ${id}`,
    nativeTitle: "",
    year,
    format: type === "anime" ? "TV (12 eps)" : "Manga",
    status: "completed",
    synopsis: "",
    genres: [],
    episodesOrChapters: "",
    studiosOrAuthors: [],
    score: null,
    rank: null,
    popularity: null,
    coverGradient: "",
    backdropGradient: "",
    verdictDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    totalReviews: 0,
    totalTracking: 0,
  };
}

describe("FranchiseSection", () => {
  it("lists titles by type with release numbers and marks the current one", () => {
    const html = renderToStaticMarkup(
      <FranchiseSection
        entries={[
          {
            title: t("s1", "anime", 2013),
            relation: "Prequel",
            isCurrent: false,
          },
          { title: t("s2", "anime", 2017), relation: null, isCurrent: true },
          { title: t("m1", "manga", 2009), relation: null, isCurrent: false },
        ]}
      />
    );
    expect(html).toContain("Franchise");
    expect(html).toContain("3 titles, in release order.");
    expect(html).toContain("Anime");
    expect(html).toContain("Manga");
    expect(html).toContain("Prequel");
    expect(html).toContain("You&#x27;re here");
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("TV · 2013");
  });

  it("renders nothing for a title on its own", () => {
    expect(
      renderToStaticMarkup(
        <FranchiseSection
          entries={[
            {
              title: t("solo", "anime", 2020),
              relation: null,
              isCurrent: true,
            },
          ]}
        />
      )
    ).toBe("");
  });
});
