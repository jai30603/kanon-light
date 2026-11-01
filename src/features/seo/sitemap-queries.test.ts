import { describe, it, expect } from "vitest";
import {
  buildSitemapTitlesQuery,
  buildSitemapCollectionsQuery,
  buildSitemapProfilesQuery,
} from "./queries";

describe("Sitemap Queries & SQL Invariants", () => {
  it("prints and verifies the real SQL for sitemap titles", () => {
    const query = buildSitemapTitlesQuery(5000, 0);
    const sql = query.toSQL();

    // Log the generated SQL for review
    console.log("SITEMAP_TITLES_SQL:\n", sql.sql);

    expect(sql.sql).toContain('"titles"');
    expect(sql.sql).toContain('"is_publishable" = $1');
    expect(sql.sql.toLowerCase()).toContain(
      'order by "titles"."updated_at" desc'
    );
    expect(sql.sql.toLowerCase()).toContain("limit $");
  });

  it("prints and verifies the real SQL for sitemap collections", () => {
    const query = buildSitemapCollectionsQuery(5000, 0);
    const sql = query.toSQL();

    // Log the generated SQL for review
    console.log("SITEMAP_COLLECTIONS_SQL:\n", sql.sql);

    expect(sql.sql).toContain('"collections"');
    expect(sql.sql).toContain('"is_public" = $');
    expect(sql.sql).toContain('"directory_unlisted" = $');
    expect(sql.sql).toContain('"admin_hidden_from_directory" = $');
    expect(sql.sql).toContain('"is_private" = $');
    expect(sql.sql).toContain('"is_suspended" = $');
    expect(sql.sql).toContain('"search_indexing_opt_out" = $');
    expect(sql.sql).toContain("EXISTS");
    expect(sql.sql.toLowerCase()).toContain(
      'order by "collections"."updated_at" desc'
    );
  });

  it("prints and verifies the real SQL for sitemap profiles", () => {
    const query = buildSitemapProfilesQuery(5000, 0);
    const sql = query.toSQL();

    // Log the generated SQL for review
    console.log("SITEMAP_PROFILES_SQL:\n", sql.sql);

    expect(sql.sql).toContain('"profiles"');
    expect(sql.sql).toContain('"is_private" = $');
    expect(sql.sql).toContain('"is_suspended" = $');
    expect(sql.sql).toContain('"search_indexing_opt_out" = $');
    // Content verification subqueries
    expect(sql.sql).toContain('EXISTS (SELECT 1 FROM "library_entries"');
    expect(sql.sql).toContain('EXISTS (SELECT 1 FROM "reviews"');
    expect(sql.sql).toContain('EXISTS (SELECT 1 FROM "collections"');
    expect(sql.sql.toLowerCase()).toContain(
      'order by "profiles"."updated_at" desc'
    );
  });
});
