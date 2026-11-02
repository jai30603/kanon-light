import { describe, it, expect } from "vitest";
import {
  buildSitemapTitlesQuery,
  buildSitemapCollectionsQuery,
  buildSitemapProfilesQuery,
  buildSitemapReviewsQuery,
  buildSitemapPostsQuery,
  buildSitemapTitlesCountQuery,
  buildSitemapCollectionsCountQuery,
  buildSitemapProfilesCountQuery,
  buildSitemapReviewsCountQuery,
  buildSitemapPostsCountQuery,
  calculateChunksForType,
  buildSitemapPlan,
} from "./queries";
import { isPostIndexable } from "./rules";

describe("Sitemap Queries & SQL Invariants", () => {
  it("prints and verifies the real SQL for sitemap count queries", () => {
    const titlesCountSql = buildSitemapTitlesCountQuery().toSQL();
    const collectionsCountSql = buildSitemapCollectionsCountQuery().toSQL();
    const profilesCountSql = buildSitemapProfilesCountQuery().toSQL();
    const reviewsCountSql = buildSitemapReviewsCountQuery().toSQL();
    const postsCountSql = buildSitemapPostsCountQuery().toSQL();

    console.log("=== SITEMAP_TITLES_COUNT_SQL ===");
    console.log(titlesCountSql.sql);
    console.log("=== SITEMAP_COLLECTIONS_COUNT_SQL ===");
    console.log(collectionsCountSql.sql);
    console.log("=== SITEMAP_PROFILES_COUNT_SQL ===");
    console.log(profilesCountSql.sql);
    console.log("=== SITEMAP_REVIEWS_COUNT_SQL ===");
    console.log(reviewsCountSql.sql);
    console.log("=== SITEMAP_REVIEWS_COUNT_PARAMS ===");
    console.log(JSON.stringify(reviewsCountSql.params));
    console.log("=== SITEMAP_POSTS_COUNT_SQL ===");
    console.log(postsCountSql.sql);
    console.log("=== SITEMAP_POSTS_COUNT_PARAMS ===");
    console.log(JSON.stringify(postsCountSql.params));

    // Verify titles count SQL
    expect(titlesCountSql.sql).toContain('"titles"');
    expect(titlesCountSql.sql).toContain('"is_publishable" = $1');
    expect(titlesCountSql.sql).toContain("count(*)::int");

    // Verify collections count SQL
    expect(collectionsCountSql.sql).toContain('"collections"');
    expect(collectionsCountSql.sql).toContain('"is_public" = $');
    expect(collectionsCountSql.sql).toContain('"directory_unlisted" = $');
    expect(collectionsCountSql.sql).toContain(
      '"admin_hidden_from_directory" = $'
    );
    expect(collectionsCountSql.sql).toContain('"search_indexing_opt_out" = $');
    expect(collectionsCountSql.sql).toContain("count(*)::int");

    // Verify profiles count SQL
    expect(profilesCountSql.sql).toContain('"profiles"');
    expect(profilesCountSql.sql).toContain('"is_private" = $');
    expect(profilesCountSql.sql).toContain('"is_suspended" = $');
    expect(profilesCountSql.sql).toContain('"search_indexing_opt_out" = $');
    expect(profilesCountSql.sql).toContain(
      'EXISTS (SELECT 1 FROM "library_entries"'
    );
    expect(profilesCountSql.sql).toContain('EXISTS (SELECT 1 FROM "reviews"');
    expect(profilesCountSql.sql).toContain(
      'EXISTS (SELECT 1 FROM "collections"'
    );
    expect(profilesCountSql.sql).toContain("count(*)::int");

    // Verify reviews count SQL (admin-hidden status carried by profiles.is_suspended)
    expect(reviewsCountSql.sql).toContain('"reviews"');
    expect(reviewsCountSql.sql).toContain('"profiles"."is_suspended" = $');
    expect(reviewsCountSql.sql).toContain('"profiles"."is_private" = $');
    expect(reviewsCountSql.sql).toContain('"search_indexing_opt_out" = $');
    expect(reviewsCountSql.sql).toContain('"titles"."is_publishable" = $');
    expect(reviewsCountSql.sql).toContain('"reviews"."contains_spoilers" = $');
    expect(reviewsCountSql.sql).toContain('char_length("reviews"."body") >= $');
    expect(reviewsCountSql.sql).toContain("count(*)::int");
    expect(reviewsCountSql.params).toEqual([
      false, // profiles.is_suspended (admin-hidden/suspended filter)
      false, // profiles.is_private
      false, // profiles.search_indexing_opt_out
      true, // titles.is_publishable
      false, // reviews.contains_spoilers
      150, // MIN_INDEXABLE_REVIEW_CHARS
    ]);

    // Verify posts count SQL (only text_post >= 200, admin-hidden status carried by profiles.is_suspended)
    expect(postsCountSql.sql).toContain('"posts"');
    expect(postsCountSql.sql).toContain('"profiles"."is_suspended" = $');
    expect(postsCountSql.sql).toContain('"profiles"."is_private" = $');
    expect(postsCountSql.sql).toContain('"search_indexing_opt_out" = $');
    expect(postsCountSql.sql).toContain('"posts"."post_type" = $');
    expect(postsCountSql.sql).toContain('char_length("posts"."body") >= $');
    expect(postsCountSql.sql).toContain("count(*)::int");
    expect(postsCountSql.params).toEqual([
      false, // profiles.is_suspended (admin-hidden/suspended filter)
      false, // profiles.is_private
      false, // profiles.search_indexing_opt_out
      "text_post", // strictly text_post only
      200, // MIN_INDEXABLE_POST_CHARS
    ]);
  });

  it("prints and verifies the real SQL for sitemap page queries with stable tie-breaker ordering", () => {
    const titlesSql = buildSitemapTitlesQuery(5000, 5000).toSQL();
    const collectionsSql = buildSitemapCollectionsQuery(5000, 5000).toSQL();
    const profilesSql = buildSitemapProfilesQuery(5000, 5000).toSQL();
    const reviewsSql = buildSitemapReviewsQuery(5000, 5000).toSQL();
    const postsSql = buildSitemapPostsQuery(5000, 5000).toSQL();

    console.log("=== SITEMAP_TITLES_PAGE_SQL ===");
    console.log(titlesSql.sql);
    console.log("=== SITEMAP_COLLECTIONS_PAGE_SQL ===");
    console.log(collectionsSql.sql);
    console.log("=== SITEMAP_PROFILES_PAGE_SQL ===");
    console.log(profilesSql.sql);
    console.log("=== SITEMAP_REVIEWS_PAGE_SQL ===");
    console.log(reviewsSql.sql);
    console.log("=== SITEMAP_REVIEWS_PAGE_PARAMS ===");
    console.log(JSON.stringify(reviewsSql.params));
    console.log("=== SITEMAP_POSTS_PAGE_SQL ===");
    console.log(postsSql.sql);
    console.log("=== SITEMAP_POSTS_PAGE_PARAMS ===");
    console.log(JSON.stringify(postsSql.params));

    // Verify stable ordering (updated_at DESC, id DESC) for titles
    expect(titlesSql.sql).toContain('"titles"');
    expect(titlesSql.sql).toContain('"is_publishable" = $1');
    expect(titlesSql.sql.toLowerCase()).toContain(
      'order by "titles"."updated_at" desc, "titles"."id" desc'
    );
    expect(titlesSql.sql.toLowerCase()).toContain("limit $");
    expect(titlesSql.sql.toLowerCase()).toContain("offset $");

    // Verify stable ordering for collections
    expect(collectionsSql.sql).toContain('"collections"');
    expect(collectionsSql.sql.toLowerCase()).toContain(
      'order by "collections"."updated_at" desc, "collections"."id" desc'
    );
    expect(collectionsSql.sql.toLowerCase()).toContain("limit $");
    expect(collectionsSql.sql.toLowerCase()).toContain("offset $");

    // Verify stable ordering for profiles
    expect(profilesSql.sql).toContain('"profiles"');
    expect(profilesSql.sql.toLowerCase()).toContain(
      'order by "profiles"."updated_at" desc, "profiles"."id" desc'
    );
    expect(profilesSql.sql.toLowerCase()).toContain("limit $");
    expect(profilesSql.sql.toLowerCase()).toContain("offset $");

    // Verify stable ordering and parameters for reviews
    expect(reviewsSql.sql).toContain('"reviews"');
    expect(reviewsSql.sql.toLowerCase()).toContain(
      'order by "reviews"."updated_at" desc, "reviews"."id" desc'
    );
    expect(reviewsSql.sql.toLowerCase()).toContain("limit $");
    expect(reviewsSql.sql.toLowerCase()).toContain("offset $");
    expect(reviewsSql.params).toEqual([
      false, // profiles.is_suspended (admin-hidden/suspended filter)
      false, // profiles.is_private
      false, // profiles.search_indexing_opt_out
      true, // titles.is_publishable
      false, // reviews.contains_spoilers
      150, // MIN_INDEXABLE_REVIEW_CHARS
      5000, // limit
      5000, // offset
    ]);

    // Verify stable ordering and parameters for posts (created_at DESC, id DESC)
    expect(postsSql.sql).toContain('"posts"');
    expect(postsSql.sql.toLowerCase()).toContain(
      'order by "posts"."created_at" desc, "posts"."id" desc'
    );
    expect(postsSql.sql.toLowerCase()).toContain("limit $");
    expect(postsSql.sql.toLowerCase()).toContain("offset $");
    expect(postsSql.params).toEqual([
      false, // profiles.is_suspended (admin-hidden/suspended filter)
      false, // profiles.is_private
      false, // profiles.search_indexing_opt_out
      "text_post", // strictly text_post only
      200, // MIN_INDEXABLE_POST_CHARS
      5000, // limit
      5000, // offset
    ]);
  });

  it("enforces that post sitemap predicate and isPostIndexable agree for every post_type", () => {
    const postTypes = [
      "text_post",
      "review",
      "verdict_share",
      "collection_share",
      "badge",
    ];

    const sitemapSql = buildSitemapPostsCountQuery().toSQL();

    // In the sitemap query, only text_post is in the where clause
    expect(sitemapSql.params).toContain("text_post");
    expect(sitemapSql.params).not.toContain("review");
    expect(sitemapSql.params).not.toContain("verdict_share");
    expect(sitemapSql.params).not.toContain("collection_share");
    expect(sitemapSql.params).not.toContain("badge");

    // Verify isPostIndexable matches the exact same rule for every post type
    for (const postType of postTypes) {
      const eligibleLong = isPostIndexable({
        masterIndexingAllowed: true,
        permalinksEnabled: true,
        postType,
        bodyLength: 250,
        author: {
          isPrivate: false,
          isSuspended: false,
          searchIndexingOptOut: false,
        },
      });

      const eligibleShort = isPostIndexable({
        masterIndexingAllowed: true,
        permalinksEnabled: true,
        postType,
        bodyLength: 50,
        author: {
          isPrivate: false,
          isSuspended: false,
          searchIndexingOptOut: false,
        },
      });

      if (postType === "text_post") {
        expect(eligibleLong).toBe(true);
        expect(eligibleShort).toBe(false);
      } else {
        // Every other post type is strictly non-indexable in both sitemap and page
        expect(eligibleLong).toBe(false);
        expect(eligibleShort).toBe(false);
      }
    }
  });
});

describe("Sitemap Chunk Sizing & URL Ranges", () => {
  it("computes chunks and ranges correctly for 0 rows", () => {
    const chunks = calculateChunksForType(0, 5000);
    expect(chunks).toEqual([]);
  });

  it("computes chunks and ranges correctly for exactly 5,000 rows", () => {
    const chunks = calculateChunksForType(5000, 5000);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toEqual({
      pageIndex: 0,
      offset: 0,
      limit: 5000,
    });
  });

  it("computes chunks and ranges correctly for 5,001 rows", () => {
    const chunks = calculateChunksForType(5001, 5000);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({
      pageIndex: 0,
      offset: 0,
      limit: 5000,
    });
    expect(chunks[1]).toEqual({
      pageIndex: 1,
      offset: 5000,
      limit: 5000,
    });
  });

  it("computes chunks and ranges correctly for 12,000 rows", () => {
    const chunks = calculateChunksForType(12000, 5000);
    expect(chunks).toHaveLength(3);
    expect(chunks[0]).toEqual({
      pageIndex: 0,
      offset: 0,
      limit: 5000,
    });
    expect(chunks[1]).toEqual({
      pageIndex: 1,
      offset: 5000,
      limit: 5000,
    });
    expect(chunks[2]).toEqual({
      pageIndex: 2,
      offset: 10000,
      limit: 5000,
    });
  });

  it("builds a complete deterministic sitemap plan matching chunk counts and assignments", () => {
    const plan = buildSitemapPlan({
      titles: 12000,
      collections: 5001,
      profiles: 5000,
      reviews: 5001,
      posts: 12000,
    });

    // 1 static + 3 titles + 2 collections + 1 profile + 2 reviews + 3 posts = 12 chunks total
    expect(plan).toHaveLength(12);

    // Chunk 0: Static
    expect(plan[0]).toEqual({
      id: 0,
      type: "static",
      pageIndex: 0,
      offset: 0,
      limit: 5000,
    });

    // Chunks 1-3: Titles
    expect(plan[1]).toEqual({
      id: 1,
      type: "titles",
      pageIndex: 0,
      offset: 0,
      limit: 5000,
    });
    expect(plan[2]).toEqual({
      id: 2,
      type: "titles",
      pageIndex: 1,
      offset: 5000,
      limit: 5000,
    });
    expect(plan[3]).toEqual({
      id: 3,
      type: "titles",
      pageIndex: 2,
      offset: 10000,
      limit: 5000,
    });

    // Chunks 4-5: Collections
    expect(plan[4]).toEqual({
      id: 4,
      type: "collections",
      pageIndex: 0,
      offset: 0,
      limit: 5000,
    });
    expect(plan[5]).toEqual({
      id: 5,
      type: "collections",
      pageIndex: 1,
      offset: 5000,
      limit: 5000,
    });

    // Chunk 6: Profiles
    expect(plan[6]).toEqual({
      id: 6,
      type: "profiles",
      pageIndex: 0,
      offset: 0,
      limit: 5000,
    });

    // Chunks 7-8: Reviews
    expect(plan[7]).toEqual({
      id: 7,
      type: "reviews",
      pageIndex: 0,
      offset: 0,
      limit: 5000,
    });
    expect(plan[8]).toEqual({
      id: 8,
      type: "reviews",
      pageIndex: 1,
      offset: 5000,
      limit: 5000,
    });

    // Chunks 9-11: Posts
    expect(plan[9]).toEqual({
      id: 9,
      type: "posts",
      pageIndex: 0,
      offset: 0,
      limit: 5000,
    });
    expect(plan[10]).toEqual({
      id: 10,
      type: "posts",
      pageIndex: 1,
      offset: 5000,
      limit: 5000,
    });
    expect(plan[11]).toEqual({
      id: 11,
      type: "posts",
      pageIndex: 2,
      offset: 10000,
      limit: 5000,
    });
  });

  it("omits reviews and posts chunks when permalinksEnabled is false", () => {
    const plan = buildSitemapPlan(
      {
        titles: 5000,
        collections: 5000,
        profiles: 5000,
        reviews: 5000,
        posts: 5000,
      },
      false
    );

    // 1 static + 1 title + 1 collection + 1 profile = 4 chunks total (0 reviews, 0 posts)
    expect(plan).toHaveLength(4);
    expect(plan.map((c) => c.type)).toEqual([
      "static",
      "titles",
      "collections",
      "profiles",
    ]);
  });
});
