import { describe, it, expect } from "vitest";
import { buildReviewVisibilityCondition } from "./visibility";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";

describe("Review Visibility Helper (buildReviewVisibilityCondition)", () => {
  it("generates correct SQL and parameter bindings for guest viewer", () => {
    const condition = buildReviewVisibilityCondition({ viewerId: null });
    const query = db
      .select({ id: schema.reviews.id })
      .from(schema.reviews)
      .innerJoin(schema.profiles, eq(schema.reviews.userId, schema.profiles.id))
      .where(condition);

    const { sql: sqlStr, params } = query.toSQL();

    // Must enforce suspension filter and private-account rule
    expect(sqlStr).toContain('"profiles"."is_suspended" = $1');
    expect(sqlStr).toContain('"profiles"."is_private" = $2');
    expect(params[0]).toBe(false);
    expect(params[1]).toBe(false);

    // Must not query blocks or follows when guest
    expect(sqlStr).not.toContain('"blocks"');
    expect(sqlStr).not.toContain('"follows"');
  });

  it("generates correct SQL and parameter bindings for logged-in viewer", () => {
    const viewerId = "11111111-1111-4111-8111-111111111111";
    const condition = buildReviewVisibilityCondition({ viewerId });
    const query = db
      .select({ id: schema.reviews.id })
      .from(schema.reviews)
      .innerJoin(schema.profiles, eq(schema.reviews.userId, schema.profiles.id))
      .where(condition);

    const { sql: sqlStr, params } = query.toSQL();

    // 1. Suspension check (allows own reviews or non-suspended)
    expect(sqlStr).toContain('"reviews"."user_id" = $1');
    expect(sqlStr).toContain('"profiles"."is_suspended" = $2');

    // 2. Private rule (public OR own OR accepted follow)
    expect(sqlStr).toContain('"profiles"."is_private" = $3');
    expect(sqlStr).toContain('SELECT 1 FROM "follows"');
    expect(sqlStr).toContain('"follows"."status" = \'accepted\'');

    // 3. Two-way block check
    expect(sqlStr).toContain('SELECT 1 FROM "blocks"');
    expect(sqlStr).toContain(
      '"blocks"."blocker_id" = $6 AND "blocks"."blocked_id" = "profiles"."id"'
    );
    expect(sqlStr).toContain(
      '"blocks"."blocker_id" = "profiles"."id" AND "blocks"."blocked_id" = $7'
    );

    expect(params).toContain(viewerId);
  });

  it("bypasses all visibility restrictions when viewerIsAdmin is true", () => {
    const condition = buildReviewVisibilityCondition({
      viewerId: "admin-id",
      viewerIsAdmin: true,
    });
    const query = db
      .select({ id: schema.reviews.id })
      .from(schema.reviews)
      .innerJoin(schema.profiles, eq(schema.reviews.userId, schema.profiles.id))
      .where(condition);

    const { sql: sqlStr } = query.toSQL();
    expect(sqlStr).not.toContain('"profiles"."is_suspended"');
    expect(sqlStr).not.toContain('"blocks"');
  });

  it("fails if any review query is built without buildReviewVisibilityCondition", () => {
    const queriesFile = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/reviews/queries.ts"),
      "utf-8"
    );

    // 1. Must import buildReviewVisibilityCondition
    expect(queriesFile).toContain(
      'import { buildReviewVisibilityCondition } from "./visibility"'
    );

    // 2. getTitleReviews must use helper
    expect(queriesFile).toMatch(
      /getTitleReviews[\s\S]*?buildReviewVisibilityCondition/
    );

    // 3. getUserReviews must use helper
    expect(queriesFile).toMatch(
      /getUserReviews[\s\S]*?buildReviewVisibilityCondition/
    );

    // 4. getSingleTitleReview must use helper
    expect(queriesFile).toMatch(
      /getSingleTitleReview[\s\S]*?buildReviewVisibilityCondition/
    );

    // 5. getReviewByIdForPermalink must use helper
    expect(queriesFile).toMatch(
      /getReviewByIdForPermalink[\s\S]*?buildReviewVisibilityCondition/
    );

    // 6. No ad-hoc block check inside queries.ts
    const adHocBlockCount = (
      queriesFile.match(/FROM \$\{schema\.blocks\}/g) || []
    ).length;
    expect(adHocBlockCount).toBe(0);
  });
});
