import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, inArray, lt, or } from "drizzle-orm";

export interface NewsAuthor {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string | null;
}

export interface NewsItemDTO {
  id: string;
  sourceType: "rss" | "user" | "admin";
  headline: string;
  excerpt: string | null;
  sourceName: string;
  sourceUrl: string | null;
  status: "approved" | "pending" | "rejected";
  publishedAt: string;
  createdAt: string;
  author: NewsAuthor | null;
}

export interface ListNewsOptions {
  sourceFilter?: "all" | "aggregated" | "community";
  limit?: number;
  cursor?: string | null;
}

export interface ListNewsResult {
  items: NewsItemDTO[];
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Decodes composite cursor: base64(publishedAtIso|id)
 */
function decodeCursor(
  cursor: string
): { publishedAt: Date; id: string } | null {
  try {
    const raw = Buffer.from(cursor, "base64").toString("utf-8");
    const [isoString, id] = raw.split("|");
    if (!isoString || !id) return null;
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return null;
    return { publishedAt: date, id };
  } catch {
    return null;
  }
}

/**
 * Encodes composite cursor: base64(publishedAtIso|id)
 */
function encodeCursor(publishedAt: Date, id: string): string {
  return Buffer.from(`${publishedAt.toISOString()}|${id}`).toString("base64");
}

/**
 * Queries approved news items with keyset cursor pagination and optional source filtering.
 * Never fetches or stores full article bodies — summaries and source links only.
 */
export async function listNews(
  options: ListNewsOptions = {}
): Promise<ListNewsResult> {
  const { sourceFilter = "all", limit = 20, cursor = null } = options;
  const safeLimit = Math.min(Math.max(1, limit), 50);

  // 1. Build where conditions
  const conditions = [
    eq(schema.newsItems.status, "approved"),
    or(
      inArray(schema.newsItems.sourceType, ["rss", "admin"]),
      and(
        eq(schema.newsItems.sourceType, "user"),
        eq(schema.profiles.isSuspended, false)
      )
    )!,
  ];

  if (sourceFilter === "aggregated") {
    conditions.push(eq(schema.newsItems.sourceType, "rss"));
  } else if (sourceFilter === "community") {
    conditions.push(inArray(schema.newsItems.sourceType, ["user", "admin"]));
  }

  // 2. Keyset cursor pagination: (published_at, id) < (cursor_published_at, cursor_id)
  if (cursor) {
    const decoded = decodeCursor(cursor);
    if (decoded) {
      conditions.push(
        or(
          lt(schema.newsItems.publishedAt, decoded.publishedAt),
          and(
            eq(schema.newsItems.publishedAt, decoded.publishedAt),
            lt(schema.newsItems.id, decoded.id)
          )
        )!
      );
    }
  }

  // 3. Query news items joining submitter profile
  const rows = await db
    .select({
      id: schema.newsItems.id,
      sourceType: schema.newsItems.sourceType,
      headline: schema.newsItems.headline,
      excerpt: schema.newsItems.excerpt,
      sourceName: schema.newsItems.sourceName,
      sourceUrl: schema.newsItems.sourceUrl,
      status: schema.newsItems.status,
      publishedAt: schema.newsItems.publishedAt,
      createdAt: schema.newsItems.createdAt,
      authorId: schema.profiles.id,
      authorUsername: schema.profiles.username,
      authorDisplayName: schema.profiles.displayName,
      authorAvatarColor: schema.profiles.avatarColor,
    })
    .from(schema.newsItems)
    .leftJoin(
      schema.profiles,
      eq(schema.newsItems.submittedBy, schema.profiles.id)
    )
    .where(and(...conditions))
    .orderBy(desc(schema.newsItems.publishedAt), desc(schema.newsItems.id))
    .limit(safeLimit + 1);

  const hasMore = rows.length > safeLimit;
  const pageRows = hasMore ? rows.slice(0, safeLimit) : rows;

  const items: NewsItemDTO[] = pageRows.map((r) => ({
    id: r.id,
    sourceType: r.sourceType as "rss" | "user" | "admin",
    headline: r.headline,
    excerpt: r.excerpt,
    sourceName: r.sourceName,
    sourceUrl: r.sourceUrl,
    status: r.status as "approved" | "pending" | "rejected",
    publishedAt: r.publishedAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
    author: r.authorId
      ? {
          id: r.authorId,
          username: r.authorUsername!,
          displayName: r.authorDisplayName,
          avatarColor: r.authorAvatarColor,
        }
      : null,
  }));

  let nextCursor: string | null = null;
  if (hasMore && pageRows.length > 0) {
    const last = pageRows[pageRows.length - 1];
    nextCursor = encodeCursor(last.publishedAt, last.id);
  }

  return {
    items,
    nextCursor,
    hasMore,
  };
}
