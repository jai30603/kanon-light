import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import type { Title } from "@/lib/types";
import {
  PostExportCard,
  StoryExportCard,
  buildShareCardModel,
  shareHost,
} from "./verdict-export-templates";
import { buildShareText, titleShareUrl } from "./share-verdict-dialog";

function t(o: Partial<Title> = {}): Title {
  return {
    id: "t1",
    slug: "aot",
    type: "anime",
    title: "Attack on Titan",
    nativeTitle: "",
    year: 2013,
    format: "TV (25 eps)",
    status: "completed",
    synopsis: "",
    genres: [],
    episodesOrChapters: "",
    studiosOrAuthors: ["Wit Studio"],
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
const counts = { 1: 0, 2: 1, 3: 0, 4: 0, 5: 2, 6: 0 };

describe("share card model", () => {
  it("uses the Kanon Score, percentages best first and a clean meta line", () => {
    const m = buildShareCardModel({
      title: t(),
      distribution: counts,
      myVerdict: 5,
    });
    expect(m.score).toBe(6);
    expect(m.total).toBe(3);
    expect(m.leans?.label).toBe("Solid");
    expect(m.rows.map((r) => r.tier.label)).toEqual([
      "GOAT",
      "Peak",
      "Solid",
      "Decent",
      "Pass",
      "Skip",
    ]);
    expect(m.rows.find((r) => r.tier.label === "Peak")?.percent).toBe(67);
    expect(m.mine?.label).toBe("Peak");
    expect(m.meta).toEqual(["Anime", "2013", "TV", "Wit Studio"]);
  });

  it("waits for three verdicts before showing a score", () => {
    const m = buildShareCardModel({
      title: t(),
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1, 6: 0 },
    });
    expect(m.score).toBeNull();
    expect(m.leans).toBeNull();
    expect(m.mine).toBeNull();
  });

  it("shows a real host only, never localhost", () => {
    expect(shareHost("https://www.kanon.app")).toBe("kanon.app");
    expect(shareHost("http://localhost:3000")).toBeNull();
    expect(shareHost(null)).toBeNull();
  });

  it("shares a clean title link and text with my verdict", () => {
    expect(titleShareUrl("https://kanon.app/", "aot")).toBe(
      "https://kanon.app/title/aot"
    );
    expect(buildShareText(t(), counts, 5)).toBe(
      "My verdict on Attack on Titan: Peak. Kanon Score 6.0/10."
    );
    expect(buildShareText(t(), counts, null)).toBe(
      "Attack on Titan on Kanon Light. Kanon Score 6.0/10."
    );
  });

  it("renders both cards with the score, my verdict and no real poster", () => {
    for (const Card of [StoryExportCard, PostExportCard]) {
      const html = renderToString(
        <Card
          title={t({
            coverImageUrl: "https://cdn.example/x.jpg",
          } as Partial<Title>)}
          distribution={counts}
          myVerdict={5}
        />
      );
      expect(html).toContain("Kanon Score");
      expect(html).toContain("My verdict");
      expect(html).toMatch(/Members say: (<!-- -->)?Solid/);
      expect(html).not.toContain("cdn.example");
    }
  });
});
