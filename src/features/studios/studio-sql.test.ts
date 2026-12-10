import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import { buildStudioQuery, buildStudioTitlesQuery } from "./sql";

let db: PGlite;

/** Same DDL as drizzle/0001_phase3_catalog.sql section 6. */
async function addStudioTables(d: PGlite) {
  await d.exec(`
    CREATE TABLE IF NOT EXISTS studios (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      slug text NOT NULL UNIQUE,
      name text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS title_studios (
      title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      studio_id uuid NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
      PRIMARY KEY (title_id, studio_id)
    );
  `);
}

async function insertStudio(slug: string, name: string) {
  const r = await db.query<{ id: string }>(
    `INSERT INTO studios (slug, name) VALUES ($1, $2) RETURNING id`,
    [slug, name]
  );
  return r.rows[0].id;
}

async function link(studioId: string, titleId: string) {
  await db.query(
    `INSERT INTO title_studios (title_id, studio_id) VALUES ($1, $2)`,
    [titleId, studioId]
  );
}

beforeEach(async () => {
  db = await createPlatformDb();
  await addStudioTables(db);
});

describe("studio page SQL", () => {
  it("counts only publishable titles, per media type", async () => {
    const mappa = await insertStudio("mappa", "MAPPA");
    await link(mappa, await insertTitle(db, "a"));
    await link(mappa, await insertTitle(db, "b"));
    await link(mappa, await insertTitle(db, "m", { type: "manga" }));
    await link(
      mappa,
      await insertTitle(db, "hidden", { is_publishable: false })
    );

    const rows = await runSql<{ name: string; type: string; titles: number }>(
      db,
      buildStudioQuery({ slug: "mappa", isDevMode: false })
    );
    expect(rows.map((r) => [r.name, r.type, r.titles])).toEqual([
      ["MAPPA", "anime", 2],
      ["MAPPA", "manga", 1],
    ]);
  });

  it("returns nothing for an unknown studio or one with only unpublishable titles", async () => {
    const empty = await insertStudio("empty", "Empty");
    await link(empty, await insertTitle(db, "x", { is_publishable: false }));
    for (const slug of ["empty", "nope"]) {
      expect(
        await runSql(db, buildStudioQuery({ slug, isDevMode: false }))
      ).toEqual([]);
    }
    // Dev unpublished mode shows it.
    expect(
      await runSql(db, buildStudioQuery({ slug: "empty", isDevMode: true }))
    ).toHaveLength(1);
  });

  it("lists publishable titles by popularity, filters by type and pages with one extra row", async () => {
    const s = await insertStudio("wb", "Warner Bros");
    const other = await insertStudio("other", "Other");
    for (let i = 1; i <= 5; i++) {
      await link(s, await insertTitle(db, `t${i}`, { popularity: 6 - i }));
    }
    await link(
      s,
      await insertTitle(db, "hid", { is_publishable: false, popularity: 0 })
    );
    await link(
      s,
      await insertTitle(db, "mg", { type: "manga", popularity: 0 })
    );
    await link(other, await insertTitle(db, "elsewhere", { popularity: 0 }));

    const page1 = await runSql<{ slug: string }>(
      db,
      buildStudioTitlesQuery({
        studioId: s,
        isDevMode: false,
        type: "anime",
        page: 1,
        pageSize: 2,
      })
    );
    expect(page1.map((r) => r.slug)).toEqual(["t5", "t4", "t3"]);

    const page3 = await runSql<{ slug: string }>(
      db,
      buildStudioTitlesQuery({
        studioId: s,
        isDevMode: false,
        type: "anime",
        page: 3,
        pageSize: 2,
      })
    );
    expect(page3.map((r) => r.slug)).toEqual(["t1"]);

    const all = await runSql<{ slug: string }>(
      db,
      buildStudioTitlesQuery({ studioId: s, isDevMode: false, page: 1 })
    );
    expect(all.map((r) => r.slug)).toEqual([
      "mg",
      "t5",
      "t4",
      "t3",
      "t2",
      "t1",
    ]);
  });

  it("clamps page numbers to 1..max", async () => {
    const s = await insertStudio("c", "C");
    await link(s, await insertTitle(db, "only"));
    const rows = await runSql<{ slug: string }>(
      db,
      buildStudioTitlesQuery({ studioId: s, isDevMode: false, page: -4 })
    );
    expect(rows.map((r) => r.slug)).toEqual(["only"]);
  });
});
