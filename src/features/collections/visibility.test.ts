import { describe, it, expect } from "vitest";
import { buildCollectionVisibilityCondition } from "./visibility";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";

describe("Collection Visibility Helper (buildCollectionVisibilityCondition)", () => {
  it("generates correct SQL for directory public listing (guest)", () => {
    const condition = buildCollectionVisibilityCondition({
      requireDirectoryPublic: true,
      viewerId: null,
    });
    const query = db
      .select({ id: schema.collections.id })
      .from(schema.collections)
      .innerJoin(
        schema.profiles,
        eq(schema.collections.userId, schema.profiles.id)
      )
      .where(condition);

    const { sql: sqlStr } = query.toSQL();

    // Must enforce public, directory not unlisted, not admin-hidden, non-private, non-suspended
    expect(sqlStr).toContain('"collections"."is_public" = $1');
    expect(sqlStr).toContain('"collections"."directory_unlisted" = $2');
    expect(sqlStr).toContain(
      '"collections"."admin_hidden_from_directory" = $3'
    );
    expect(sqlStr).toContain('"profiles"."is_private" = $4');
    expect(sqlStr).toContain('"profiles"."is_suspended" = $5');

    // Must enforce rights-gating: at least one publishable item
    expect(sqlStr).toContain('SELECT 1 FROM "collection_items" ci');
    expect(sqlStr).toContain('ci.collection_id = "collections"."id"');
    expect(sqlStr).toContain("t.is_publishable = true");

    // Guest has no blocks check
    expect(sqlStr).not.toContain('"blocks"');
  });

  it("generates correct SQL for directory public listing (logged in)", () => {
    const viewerId = "11111111-1111-4111-8111-111111111111";
    const condition = buildCollectionVisibilityCondition({
      requireDirectoryPublic: true,
      viewerId,
    });
    const query = db
      .select({ id: schema.collections.id })
      .from(schema.collections)
      .innerJoin(
        schema.profiles,
        eq(schema.collections.userId, schema.profiles.id)
      )
      .where(condition);

    const { sql: sqlStr, params } = query.toSQL();

    // Two-way block check must be included
    expect(sqlStr).toContain('SELECT 1 FROM "blocks"');
    expect(sqlStr).toContain(
      '"blocks"."blocker_id" = $6 AND "blocks"."blocked_id" = "collections"."user_id"'
    );
    expect(sqlStr).toContain(
      '"blocks"."blocker_id" = "collections"."user_id" AND "blocks"."blocked_id" = $7'
    );
    expect(params).toContain(viewerId);
  });

  it("generates correct SQL for direct/user access (logged in)", () => {
    const viewerId = "22222222-2222-4222-8222-222222222222";
    const condition = buildCollectionVisibilityCondition({ viewerId });
    const query = db
      .select({ id: schema.collections.id })
      .from(schema.collections)
      .innerJoin(
        schema.profiles,
        eq(schema.collections.userId, schema.profiles.id)
      )
      .where(condition);

    const { sql: sqlStr, params } = query.toSQL();

    // Owner can view own collections
    expect(sqlStr).toContain('"collections"."user_id" = $1');

    // Otherwise: public, non-suspended, (public profile or accepted follow), not blocked
    expect(sqlStr).toContain('"collections"."is_public" = $2');
    expect(sqlStr).toContain('"profiles"."is_suspended" = $3');
    expect(sqlStr).toContain('"profiles"."is_private" = $4');
    expect(sqlStr).toContain('SELECT 1 FROM "follows"');
    expect(sqlStr).toContain('"follows"."status" = \'accepted\'');
    expect(sqlStr).toContain('SELECT 1 FROM "blocks"');
    expect(params).toContain(viewerId);
  });

  it("bypasses all visibility checks when viewerIsAdmin is true", () => {
    const condition = buildCollectionVisibilityCondition({
      viewerId: "admin-id",
      viewerIsAdmin: true,
      requireDirectoryPublic: true,
    });
    const query = db
      .select({ id: schema.collections.id })
      .from(schema.collections)
      .innerJoin(
        schema.profiles,
        eq(schema.collections.userId, schema.profiles.id)
      )
      .where(condition);

    const { sql: sqlStr } = query.toSQL();
    expect(sqlStr).not.toContain('"profiles"."is_suspended"');
    expect(sqlStr).not.toContain('"blocks"');
    expect(sqlStr).not.toContain('"collections"."is_public"');
  });

  it("fails if collection queries do not use buildCollectionVisibilityCondition", () => {
    const queriesFile = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/collections/queries.ts"),
      "utf-8"
    );

    // 1. Must import buildCollectionVisibilityCondition
    expect(queriesFile).toContain("buildCollectionVisibilityCondition");

    // 2. getUserCollections must use helper
    expect(queriesFile).toMatch(
      /getUserCollections[\s\S]*?buildCollectionVisibilityCondition/
    );

    // 3. getCollectionDetail must use helper
    expect(queriesFile).toMatch(
      /getCollectionDetail[\s\S]*?buildCollectionVisibilityCondition/
    );

    // 4. getPublicCollectionsFeaturingTitle must use helper
    expect(queriesFile).toMatch(
      /getPublicCollectionsFeaturingTitle[\s\S]*?buildCollectionVisibilityCondition/
    );

    // 5. getCollectionsDirectory must use helper
    expect(queriesFile).toMatch(
      /getCollectionsDirectory[\s\S]*?buildCollectionVisibilityCondition/
    );
  });
});
