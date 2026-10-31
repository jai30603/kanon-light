import { describe, it, expect } from "vitest";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, or, inArray, desc } from "drizzle-orm";

describe("News Query Architecture (listNews)", () => {
  it("generates correct SQL with LEFT JOIN to profiles and suspension filter", () => {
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

    const query = db
      .select({
        id: schema.newsItems.id,
        sourceType: schema.newsItems.sourceType,
        headline: schema.newsItems.headline,
        authorUsername: schema.profiles.username,
      })
      .from(schema.newsItems)
      .leftJoin(
        schema.profiles,
        eq(schema.newsItems.submittedBy, schema.profiles.id)
      )
      .where(and(...conditions))
      .orderBy(desc(schema.newsItems.publishedAt), desc(schema.newsItems.id))
      .limit(21);

    const { sql: sqlStr, params } = query.toSQL();

    // 1. Verify LEFT JOIN (not INNER JOIN) so items without submitter profile are kept
    expect(sqlStr).toContain('left join "profiles" on');
    expect(sqlStr).not.toContain('inner join "profiles" on');

    // 2. Verify status check
    expect(sqlStr).toContain('"news_items"."status" = $1');
    expect(params[0]).toBe("approved");

    // 3. Verify RSS/Admin exemption vs user suspension check
    expect(sqlStr).toContain('"news_items"."source_type" in ($2, $3)');
    expect(sqlStr).toContain('"news_items"."source_type" = $4');
    expect(sqlStr).toContain('"profiles"."is_suspended" = $5');
    expect(params).toContain("rss");
    expect(params).toContain("admin");
    expect(params).toContain("user");
    expect(params).toContain(false);
  });
});
