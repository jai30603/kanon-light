import { describe, it, expect } from "vitest";
import { cleanExcerpt, parseAnnRssFeed } from "../adapters/rss";

describe("RSS Ingestion Adapter", () => {
  describe("cleanExcerpt", () => {
    it("returns null for empty or null text", () => {
      expect(cleanExcerpt("")).toBe(null);
      expect(cleanExcerpt("   ")).toBe(null);
      // @ts-expect-error testing invalid input
      expect(cleanExcerpt(null)).toBe(null);
    });

    it("strips HTML tags and collapses whitespace", () => {
      const raw =
        "<p>First paragraph with <b>bold</b> text.</p><br/><p>Second line &amp; more.</p>";
      const cleaned = cleanExcerpt(raw);
      expect(cleaned).toBe(
        "First paragraph with bold text. Second line & more."
      );
    });

    it("decodes common HTML entities", () => {
      const raw =
        "Anime &amp; Manga &quot;News&quot; &#039;Updates&#039; &copy; 2026";
      const cleaned = cleanExcerpt(raw);
      expect(cleaned).toContain("Anime & Manga \"News\" 'Updates'");
    });

    it("truncates excerpt exceeding max length to 500 characters cleanly", () => {
      const longText = "Word ".repeat(150); // ~750 characters
      const cleaned = cleanExcerpt(longText, 500);
      expect(cleaned).not.toBe(null);
      expect(cleaned!.length).toBeLessThanOrEqual(500);
      expect(cleaned!.endsWith("...")).toBe(true);
    });
  });

  describe("parseAnnRssFeed", () => {
    const SAMPLE_RSS = `<?xml version="1.0" encoding="utf-8" ?>
<rss version="2.0">
  <channel>
    <title>Anime News Network - News</title>
    <link>https://www.animenewsnetwork.com/news/</link>
    <item>
      <title>Demon Slayer Season 5 Announced</title>
      <link>https://www.animenewsnetwork.com/news/2026-10-04/demon-slayer-s5/</link>
      <description>&lt;p&gt;Ufotable confirms the next cinematic arc for late 2026.&lt;/p&gt;</description>
      <pubDate>Sun, 04 Oct 2026 12:00:00 GMT</pubDate>
    </item>
    <item>
      <title>Chainsaw Man Part 2 Anime Trailer Released</title>
      <link>https://www.animenewsnetwork.com/news/2026-10-04/chainsaw-man-part2/</link>
      <description>MAPPA releases official preview trailer with new theme song.</description>
      <pubDate>Sun, 04 Oct 2026 11:30:00 GMT</pubDate>
    </item>
  </channel>
</rss>`;

    it("parses valid RSS feed into standardized news items", () => {
      const items = parseAnnRssFeed(SAMPLE_RSS);
      expect(items).toHaveLength(2);

      const [first, second] = items;
      expect(first.headline).toBe("Demon Slayer Season 5 Announced");
      expect(first.sourceUrl).toBe(
        "https://www.animenewsnetwork.com/news/2026-10-04/demon-slayer-s5/"
      );
      expect(first.sourceName).toBe("Anime News Network");
      expect(first.sourceType).toBe("rss");
      expect(first.status).toBe("approved");
      expect(first.excerpt).toBe(
        "Ufotable confirms the next cinematic arc for late 2026."
      );
      expect(first.publishedAt.toISOString()).toBe("2026-10-04T12:00:00.000Z");

      expect(second.headline).toBe(
        "Chainsaw Man Part 2 Anime Trailer Released"
      );
      expect(second.sourceUrl).toBe(
        "https://www.animenewsnetwork.com/news/2026-10-04/chainsaw-man-part2/"
      );
    });

    it("handles single item element gracefully without errors", () => {
      const SINGLE_ITEM_RSS = `<?xml version="1.0" encoding="utf-8" ?>
<rss version="2.0">
  <channel>
    <item>
      <title>Standalone News Article</title>
      <link>https://www.animenewsnetwork.com/news/standalone/</link>
      <description>Short summary of standalone news.</description>
      <pubDate>Sun, 04 Oct 2026 10:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>`;

      const items = parseAnnRssFeed(SINGLE_ITEM_RSS);
      expect(items).toHaveLength(1);
      expect(items[0].headline).toBe("Standalone News Article");
    });

    it("returns empty array for invalid or empty XML", () => {
      expect(parseAnnRssFeed("")).toEqual([]);
      expect(parseAnnRssFeed("<xml></xml>")).toEqual([]);
    });

    it("truncates headline exceeding 200 characters", () => {
      const LONG_HEADLINE = "A".repeat(250);
      const XML = `<?xml version="1.0" encoding="utf-8" ?>
<rss version="2.0">
  <channel>
    <item>
      <title>${LONG_HEADLINE}</title>
      <link>https://example.com/long</link>
      <description>Summary</description>
    </item>
  </channel>
</rss>`;
      const items = parseAnnRssFeed(XML);
      expect(items).toHaveLength(1);
      expect(items[0].headline.length).toBeLessThanOrEqual(200);
      expect(items[0].headline.endsWith("...")).toBe(true);
    });
  });

  describe("Idempotent Deduplication Logic", () => {
    it("filters out items whose source_url already exists", () => {
      const existingUrls = new Set([
        "https://www.animenewsnetwork.com/news/existing-1/",
        "https://www.animenewsnetwork.com/news/existing-2/",
      ]);

      const candidates = [
        {
          headline: "Old News 1",
          sourceUrl: "https://www.animenewsnetwork.com/news/existing-1/",
          sourceType: "rss" as const,
          sourceName: "Anime News Network",
          status: "approved" as const,
          excerpt: "Excerpt",
          publishedAt: new Date(),
        },
        {
          headline: "Brand New Article",
          sourceUrl: "https://www.animenewsnetwork.com/news/new-article/",
          sourceType: "rss" as const,
          sourceName: "Anime News Network",
          status: "approved" as const,
          excerpt: "Fresh Excerpt",
          publishedAt: new Date(),
        },
      ];

      const newToInsert = candidates.filter(
        (c) => !existingUrls.has(c.sourceUrl)
      );
      expect(newToInsert).toHaveLength(1);
      expect(newToInsert[0].headline).toBe("Brand New Article");
    });
  });
});
