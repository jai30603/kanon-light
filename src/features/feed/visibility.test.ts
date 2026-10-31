import { describe, it, expect } from "vitest";
import { buildPostVisibilityCondition } from "./visibility";
import { db } from "@/db";
import * as schema from "@/db/schema";
import fs from "node:fs";
import path from "node:path";

describe("Shared Post Visibility Helper (buildPostVisibilityCondition)", () => {
  it("generates correct SQL and parameter bindings for guest viewer", () => {
    const condition = buildPostVisibilityCondition({ viewerId: null });
    const query = db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
      .where(condition);

    const { sql: sqlStr, params } = query.toSQL();

    // Must enforce suspension filter and private-account rule
    expect(sqlStr).toContain('"profiles"."is_suspended" = $1');
    expect(sqlStr).toContain('"profiles"."is_private" = $2');
    expect(params[0]).toBe(false); // is_suspended = false
    expect(params[1]).toBe(false); // is_private = false

    // Must not attempt viewer blocks or viewer follows check when guest
    expect(sqlStr).not.toContain('"blocks"');
    expect(sqlStr).not.toContain('"follows"');
  });

  it("generates correct SQL and parameter bindings for logged-in viewer", () => {
    const viewerId = "11111111-1111-4111-8111-111111111111";
    const condition = buildPostVisibilityCondition({ viewerId });
    const query = db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
      .where(condition);

    const { sql: sqlStr, params } = query.toSQL();

    // 1. Suspension filter
    expect(sqlStr).toContain('"profiles"."is_suspended" = $1');
    expect(params).toContain(false);

    // 2. Private rule: public OR own post OR accepted follow
    expect(sqlStr).toContain('"profiles"."is_private" = $2');
    expect(sqlStr).toContain('"posts"."user_id" = $3');
    expect(sqlStr).toContain('SELECT 1 FROM "follows"');
    expect(sqlStr).toContain('"follows"."status" = \'accepted\'');

    // 3. Two-way block check
    expect(sqlStr).toContain('SELECT 1 FROM "blocks"');
    expect(sqlStr).toContain(
      '"blocks"."blocker_id" = $5 AND "blocks"."blocked_id" = "posts"."user_id"'
    );
    expect(sqlStr).toContain(
      '"blocks"."blocker_id" = "posts"."user_id" AND "blocks"."blocked_id" = $6'
    );

    // Verify viewerId is bound to block and follow checks
    expect(params).toContain(viewerId);
  });

  it("generates self-exclusion condition when excludeSelf is true", () => {
    const viewerId = "11111111-1111-4111-8111-111111111111";
    const condition = buildPostVisibilityCondition({
      viewerId,
      excludeSelf: true,
    });
    const query = db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
      .where(condition);

    const { sql: sqlStr, params } = query.toSQL();

    // Must explicitly exclude self
    expect(sqlStr).toContain('"posts"."user_id" != $2::uuid');
    expect(params).toContain(viewerId);
    expect(sqlStr).toContain('"profiles"."is_suspended" = $1');
  });

  it("fails if any feed query function is built without the shared visibility helper", () => {
    const queriesFile = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/feed/queries.ts"),
      "utf-8"
    );
    const actionsFile = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/feed/actions.ts"),
      "utf-8"
    );

    // 1. queries.ts MUST import and use buildPostVisibilityCondition
    expect(queriesFile).toContain(
      'import { buildPostVisibilityCondition } from "./visibility"'
    );
    expect(queriesFile).toMatch(
      /buildPostVisibilityCondition\(\s*\{\s*viewerId\s*\}\s*\)/
    );

    // 2. actions.ts MUST import and use buildPostVisibilityCondition in getNewPostsCountAction
    expect(actionsFile).toContain(
      'import { buildPostVisibilityCondition } from "./visibility"'
    );
    expect(actionsFile).toMatch(
      /buildPostVisibilityCondition\(\s*\{\s*viewerId,\s*excludeSelf:\s*true,?\s*\}\s*\)/
    );

    // 3. getPostsByIds MUST use buildPostVisibilityCondition
    const getPostsByIdsSection = queriesFile.slice(
      queriesFile.indexOf("export async function getPostsByIds")
    );
    expect(getPostsByIdsSection).toContain(
      "buildPostVisibilityCondition({ viewerId })"
    );

    // 4. Neither file may construct ad-hoc hand-rolled NOT EXISTS blocks queries for feed visibility
    const adHocBlockMatchesInFeed = (
      queriesFile.match(/FROM \$\{schema\.blocks\}/g) || []
    ).length;
    // queries.ts should not have its own ad-hoc block SQL (all delegated to visibility.ts)
    expect(adHocBlockMatchesInFeed).toBe(0);
  });
});

import { eq } from "drizzle-orm";
