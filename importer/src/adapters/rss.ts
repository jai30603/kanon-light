import { XMLParser } from "fast-xml-parser";
import { eq } from "drizzle-orm";
import { schema } from "../db.js";

export const ANN_RSS_URL =
  "https://www.animenewsnetwork.com/news/rss.xml?ann-edition=us";

export interface ParsedNewsItem {
  headline: string;
  excerpt: string | null;
  sourceName: string;
  sourceUrl: string;
  sourceType: "rss";
  status: "approved";
  publishedAt: Date;
}

/**
 * Strips HTML tags and normalizes whitespace, truncating to max 500 characters.
 * Never fetches or stores full article bodies — summaries only.
 */
export function cleanExcerpt(
  rawHtmlOrText: string,
  maxLength = 500
): string | null {
  if (!rawHtmlOrText || typeof rawHtmlOrText !== "string") {
    return null;
  }

  // 1. Strip HTML tags
  let cleaned = rawHtmlOrText.replace(/<[^>]*>/g, " ");

  // 2. Decode basic HTML entities
  cleaned = cleaned
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#xA9;/g, "©")
    .replace(/&nbsp;/g, " ");

  // 3. Collapse multiple whitespace/newlines
  cleaned = cleaned.replace(/\s+/g, " ").trim();

  if (!cleaned) {
    return null;
  }

  // 4. Truncate to max characters with clean word boundary
  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  const truncated = cleaned.slice(0, maxLength - 3);
  const lastSpace = truncated.lastIndexOf(" ");
  if (lastSpace > maxLength * 0.7) {
    return `${truncated.slice(0, lastSpace)}...`;
  }
  return `${truncated}...`;
}

/**
 * Parses RSS XML into standardized ParsedNewsItem array.
 */
export function parseAnnRssFeed(xmlText: string): ParsedNewsItem[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    trimValues: true,
  });

  const parsed = parser.parse(xmlText);
  const items = parsed?.rss?.channel?.item;

  if (!items) {
    return [];
  }

  const rawItemList = Array.isArray(items) ? items : [items];
  const results: ParsedNewsItem[] = [];

  for (const raw of rawItemList) {
    const title = typeof raw.title === "string" ? raw.title.trim() : "";
    const link = typeof raw.link === "string" ? raw.link.trim() : "";
    const desc =
      typeof raw.description === "string"
        ? raw.description
        : typeof raw["content:encoded"] === "string"
          ? raw["content:encoded"]
          : "";

    if (!title || !link) {
      continue;
    }

    // Truncate headline to 200 chars max per database schema
    const headline = title.length > 200 ? `${title.slice(0, 197)}...` : title;
    const excerpt = cleanExcerpt(desc, 500);

    let publishedAt = new Date();
    if (raw.pubDate) {
      const parsedDate = new Date(raw.pubDate);
      if (!isNaN(parsedDate.getTime())) {
        publishedAt = parsedDate;
      }
    }

    results.push({
      headline,
      excerpt,
      sourceName: "Anime News Network",
      sourceUrl: link,
      sourceType: "rss",
      status: "approved",
      publishedAt,
    });
  }

  return results;
}

export interface IngestRssResult {
  totalFetched: number;
  insertedCount: number;
  skippedCount: number;
  items: ParsedNewsItem[];
}

/**
 * Fetches and ingests latest ANN RSS news items idempotently.
 * Deduplicates by source_url so repeated runs do not duplicate items.
 */
export async function ingestAnnRss(
  dbInstance: ReturnType<typeof import("../db").getImporterDb>,
  feedUrl: string = ANN_RSS_URL
): Promise<IngestRssResult> {
  const response = await fetch(feedUrl, {
    headers: {
      "User-Agent": "KanonLight-News-Importer/1.0",
      Accept: "application/rss+xml, application/xml, text/xml",
    },
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch RSS feed from ${feedUrl}: ${response.status} ${response.statusText}`
    );
  }

  const xmlText = await response.text();
  const parsedItems = parseAnnRssFeed(xmlText);

  if (parsedItems.length === 0) {
    return {
      totalFetched: 0,
      insertedCount: 0,
      skippedCount: 0,
      items: [],
    };
  }

  // Idempotent deduplication against existing news_items
  const existingRows = await dbInstance
    .select({ sourceUrl: schema.newsItems.sourceUrl })
    .from(schema.newsItems)
    .where(eq(schema.newsItems.sourceType, "rss"));

  const existingUrls = new Set(
    existingRows
      .map((r: { sourceUrl: string | null }) => r.sourceUrl)
      .filter(Boolean)
  );

  const newItemsToInsert = parsedItems.filter(
    (item) => !existingUrls.has(item.sourceUrl)
  );

  if (newItemsToInsert.length > 0) {
    await dbInstance.insert(schema.newsItems).values(
      newItemsToInsert.map((item) => ({
        sourceType: item.sourceType,
        headline: item.headline,
        excerpt: item.excerpt,
        sourceName: item.sourceName,
        sourceUrl: item.sourceUrl,
        status: item.status,
        publishedAt: item.publishedAt,
      }))
    );
  }

  return {
    totalFetched: parsedItems.length,
    insertedCount: newItemsToInsert.length,
    skippedCount: parsedItems.length - newItemsToInsert.length,
    items: parsedItems,
  };
}
