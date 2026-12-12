import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import type { Title } from "@/lib/types";
import { PostExportCard, StoryExportCard } from "./verdict-export-templates";
import {
  QUOTE_MAX,
  buildShareCardModel,
  buildShareText,
  findHotTake,
  makeQuote,
  shareHost,
  titleShareUrl,
} from "./share-card-model";
import { qrPath } from "./qr-code";
import {
  SharedByBanner,
  parseSharedBy,
} from "@/app/title/[slug]/shared-by-banner";
import { DEFAULT_PLATFORM_FEATURES } from "@/features/platform/features";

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
    expect(titleShareUrl("https://kanon.app", "aot", "Jai_30")).toBe(
      "https://kanon.app/title/aot?from=jai_30"
    );
    const text = (myVerdict: number | null, distribution = counts) =>
      buildShareText(
        buildShareCardModel({ title: t(), distribution, myVerdict }),
        "Attack on Titan"
      );
    expect(text(5)).toBe(
      "My verdict on Attack on Titan: Peak. Kanon Score 6.0/10. What's yours?"
    );
    expect(text(null)).toBe(
      "Attack on Titan on Kanon Light. Kanon Score 6.0/10. What's yours?"
    );
    expect(text(1, { ...counts, 1: 1, 2: 0, 5: 4 })).toContain(
      "Hot take: I say Skip on Attack on Titan, members say "
    );
  });

  it("quotes my review without spoilers, cut at a word", () => {
    expect(makeQuote({ content: " So\n good ", isSpoiler: false })).toBe(
      "So good"
    );
    expect(makeQuote({ content: "He dies", isSpoiler: true })).toBeNull();
    const long = makeQuote({ content: "word ".repeat(60), isSpoiler: false });
    expect(long!.length).toBeLessThanOrEqual(QUOTE_MAX);
    expect(long).toMatch(/word…$/);
    const hidden = buildShareCardModel({
      title: t(),
      distribution: counts,
      myVerdict: null,
      review: { content: "Great", isSpoiler: false },
    });
    expect(hidden.quote).toBeNull();
  });

  it("calls a hot take only two tiers from three other verdicts", () => {
    const peaks = { 1: 1, 2: 0, 3: 0, 4: 0, 5: 3, 6: 0 };
    expect(findHotTake(peaks, 1)?.members.label).toBe("Peak");
    expect(findHotTake(peaks, 5)).toBeNull();
    expect(findHotTake({ ...peaks, 5: 2 }, 1)).toBeNull();
    expect(findHotTake(peaks, null)).toBeNull();
  });

  it("draws a QR code for the link", () => {
    const { size, d } = qrPath("https://kanon.app/title/aot");
    expect(size).toBeGreaterThanOrEqual(21);
    expect(d.startsWith("M")).toBe(true);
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
          username="jai"
          review={{ content: "Best finale ever", isSpoiler: false }}
          shareUrl="https://kanon.app/title/aot"
        />
      );
      expect(html).toContain("Kanon Score");
      expect(html).toContain("@jai&#x27;s verdict");
      expect(html).toContain("Best finale ever");
      expect(html.includes("Scan to give your verdict")).toBe(
        Card === StoryExportCard
      );
      expect(html).toMatch(/Members say: (<!-- -->)?Solid/);
      expect(html).not.toContain("cdn.example");
    }
  });
});

describe("shared links", () => {
  it("accepts only a real username in ?from=", () => {
    expect(parseSharedBy("Jai_30")).toBe("jai_30");
    expect(parseSharedBy("../admin")).toBeNull();
    expect(parseSharedBy(["a", "b"])).toBeNull();
    expect(parseSharedBy(undefined)).toBeNull();
  });

  it("links the banner to the taste invite", () => {
    const html = renderToString(
      <SharedByBanner
        username="jai"
        displayName="Jai"
        avatarColor="text-accent-fg"
      />
    );
    expect(html).toContain('href="/join/jai"');
    expect(html).toContain("@jai");
  });

  it("keeps link previews off until an admin turns them on", () => {
    expect(DEFAULT_PLATFORM_FEATURES.sharePreviews).toBe(false);
  });
});
