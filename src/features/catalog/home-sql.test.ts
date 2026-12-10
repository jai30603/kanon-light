import { beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import { buildPlatformTitleIdsQuery, buildTopPlatformsQuery } from "./home-sql";

let db: PGlite;

beforeEach(async () => {
  db = await createPlatformDb();
  await db.exec(`
    CREATE TABLE IF NOT EXISTS title_streaming_links (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      platform_name text NOT NULL,
      url text NOT NULL
    );
  `);
});

async function link(titleId: string, platform: string) {
  await db.query(
    `INSERT INTO title_streaming_links (title_id, platform_name, url) VALUES ($1, $2, 'https://example.com')`,
    [titleId, platform]
  );
}

describe("buildTopPlatformsQuery", () => {
  it("ranks services by visible titles and drops small ones", async () => {
    const a = await insertTitle(db, "a");
    const b = await insertTitle(db, "b");
    const c = await insertTitle(db, "c");
    const hidden = await insertTitle(db, "hidden", { is_publishable: false });
    for (const t of [a, b, c]) await link(t, "Crunchyroll");
    await link(a, "Netflix");
    await link(b, "Netflix");
    await link(hidden, "Netflix");
    await link(c, "Tiny");

    const rows = await runSql<{ platform_name: string; titles: number }>(
      db,
      buildTopPlatformsQuery({ limit: 5, minTitles: 2, isDevMode: false })
    );
    expect(rows).toEqual([
      { platform_name: "Crunchyroll", titles: 3 },
      { platform_name: "Netflix", titles: 2 },
    ]);
  });
});

describe("buildPlatformTitleIdsQuery", () => {
  it("lists one service's titles, most popular first", async () => {
    const low = await insertTitle(db, "low", { popularity: 90 });
    const top = await insertTitle(db, "top", { popularity: 2 });
    const unranked = await insertTitle(db, "unranked", { popularity: 0 });
    const other = await insertTitle(db, "other", { popularity: 1 });
    for (const t of [low, top, unranked]) await link(t, "Netflix");
    await link(other, "Hulu");

    const rows = await runSql<{ title_id: string }>(
      db,
      buildPlatformTitleIdsQuery({
        platform: "Netflix",
        limit: 10,
        isDevMode: false,
      })
    );
    expect(rows.map((r) => r.title_id)).toEqual([top, low, unranked]);
  });
});
