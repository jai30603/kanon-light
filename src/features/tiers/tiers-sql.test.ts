import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  follow,
  insertProfile,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import {
  buildTierListItemsQuery,
  buildTierListQuery,
  buildTierListsQuery,
} from "./sql";
import {
  DEFAULT_TIERS,
  normaliseTierItems,
  tierFill,
  tierKeyFor,
} from "./rules";

let db: PGlite;
beforeEach(async () => {
  db = await createPlatformDb();
});

async function makeList(
  userId: string,
  name: string,
  items: Array<[string, string]> = [],
  isPublic = true
): Promise<string> {
  const r = await db.query<{ id: string }>(
    `INSERT INTO tier_lists (user_id, name, is_public, tiers) VALUES ($1, $2, $3, $4::jsonb) RETURNING id`,
    [userId, name, isPublic, JSON.stringify(DEFAULT_TIERS)]
  );
  const id = r.rows[0].id;
  let pos = 0;
  for (const [titleId, tier] of items) {
    await db.query(
      `INSERT INTO tier_list_items (tier_list_id, title_id, tier_key, position) VALUES ($1, $2, $3, $4)`,
      [id, titleId, tier, pos++]
    );
  }
  return id;
}

describe("tier list SQL", () => {
  it("shows public lists from visible owners and the viewer's own private ones", async () => {
    const viewer = await insertProfile(db, "viewer");
    const pub = await insertProfile(db, "pub");
    const priv = await insertProfile(db, "priv", { is_private: true });
    const privFollowed = await insertProfile(db, "privf", {
      is_private: true,
    });
    const sus = await insertProfile(db, "sus", { is_suspended: true });
    const blocker = await insertProfile(db, "blocker");
    await follow(db, viewer, privFollowed);
    await db.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`,
      [blocker, viewer]
    );

    const a = await makeList(pub, "pub list");
    await makeList(pub, "pub draft", [], false);
    await makeList(priv, "priv list");
    const b = await makeList(privFollowed, "followed list");
    await makeList(sus, "sus list");
    await makeList(blocker, "blocker list");
    const mine = await makeList(viewer, "my draft", [], false);

    const rows = await runSql<{ id: string }>(
      db,
      buildTierListsQuery({ viewerId: viewer, isDevMode: false, limit: 20 })
    );
    expect(rows.map((r) => r.id).sort()).toEqual([a, b, mine].sort());

    const guest = await runSql<{ id: string }>(
      db,
      buildTierListQuery({ id: mine, viewerId: null })
    );
    expect(guest).toHaveLength(0);
  });

  it("returns items in tier order with publishable titles only, and a 4-title preview", async () => {
    const owner = await insertProfile(db, "owner");
    const t1 = await insertTitle(db, "t1");
    const t2 = await insertTitle(db, "t2");
    const t3 = await insertTitle(db, "t3");
    const hidden = await insertTitle(db, "hidden", { is_publishable: false });
    const id = await makeList(owner, "list", [
      [t3, "b"],
      [hidden, "s"],
      [t1, "s"],
      [t2, "a"],
    ]);

    const items = await runSql<{ slug: string; tier_key: string }>(
      db,
      buildTierListItemsQuery({ id, isDevMode: false })
    );
    expect(items.map((i) => i.slug).sort()).toEqual(["t1", "t2", "t3"]);

    const [summary] = await runSql<{
      item_count: number;
      preview: Array<{ slug: string }>;
    }>(db, buildTierListsQuery({ viewerId: null, isDevMode: false, limit: 5 }));
    expect(summary.item_count).toBe(3);
    expect(summary.preview.map((p) => p.slug)).toEqual(["t1", "t2", "t3"]);
  });
});

describe("tier list rules", () => {
  it("drops unknown tiers and duplicate titles, numbering positions per tier", () => {
    expect(
      normaliseTierItems(DEFAULT_TIERS, [
        { titleId: "x", tierKey: "s" },
        { titleId: "y", tierKey: "s" },
        { titleId: "x", tierKey: "a" },
        { titleId: "z", tierKey: "zz" },
        { titleId: "w", tierKey: "a" },
      ])
    ).toEqual([
      { titleId: "x", tierKey: "s", position: 0 },
      { titleId: "y", tierKey: "s", position: 1 },
      { titleId: "w", tierKey: "a", position: 0 },
    ]);
  });

  it("makes safe unique keys and clamps fills", () => {
    expect(tierKeyFor("God Tier!", new Set())).toBe("god_tier");
    expect(tierKeyFor("S", new Set(["s"]))).toBe("s_2");
    expect(tierKeyFor("???", new Set())).toBe("tier");
    expect(tierFill(99)).toBe(tierFill(7));
    expect(tierFill(0)).not.toMatch(/verdict/);
  });
});
