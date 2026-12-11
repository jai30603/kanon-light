import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import {
  buildInterestCountsQuery,
  buildMostFiredIdsQuery,
  buildToggleInterestQuery,
} from "./sql";

const MIGRATION_0038 = readFileSync(
  path.join(process.cwd(), "drizzle/0038_title_interests.sql"),
  "utf-8"
);

let db: PGlite;

beforeEach(async () => {
  db = await createPlatformDb();
  await db.exec(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
    END $$;
  `);
  await db.exec(MIGRATION_0038);
});

type Toggle = { found: boolean; interested: boolean; total: number };

const toggle = (userId: string, titleId: string) =>
  runSql<Toggle>(
    db,
    buildToggleInterestQuery({ userId, titleId, isDevMode: false })
  ).then((r) => r[0]);

describe("migration 0038", () => {
  it("is safe to re-run and gives client roles no access", async () => {
    await db.exec(MIGRATION_0038);
    const { rows } = await db.query<{ ok: boolean }>(
      `SELECT has_table_privilege('anon', 'title_interests', 'SELECT') AS ok`
    );
    expect(rows[0].ok).toBe(false);
  });
});

describe("buildToggleInterestQuery", () => {
  it("adds then removes the fire and reports the total", async () => {
    const a = await insertProfile(db, "fa");
    const b = await insertProfile(db, "fb");
    const t = await insertTitle(db, "soon", { status: "upcoming" });
    expect(await toggle(a, t)).toEqual({
      found: true,
      interested: true,
      total: 1,
    });
    expect(await toggle(b, t)).toEqual({
      found: true,
      interested: true,
      total: 2,
    });
    expect(await toggle(a, t)).toEqual({
      found: true,
      interested: false,
      total: 1,
    });
  });

  it("refuses titles that are out or hidden", async () => {
    const a = await insertProfile(db, "fc");
    const out = await insertTitle(db, "out", { status: "releasing" });
    const hidden = await insertTitle(db, "hidden", {
      status: "upcoming",
      is_publishable: false,
    });
    expect((await toggle(a, out)).found).toBe(false);
    expect((await toggle(a, hidden)).found).toBe(false);
    const { rows } = await db.query(`SELECT * FROM title_interests`);
    expect(rows).toHaveLength(0);
  });
});

describe("buildMostFiredIdsQuery", () => {
  it("ranks this week's fires first and ignores suspended members", async () => {
    const a = await insertProfile(db, "fd");
    const b = await insertProfile(db, "fe");
    const banned = await insertProfile(db, "ff", { is_suspended: true });
    const recent = await insertTitle(db, "recent", { status: "upcoming" });
    const old = await insertTitle(db, "old", { status: "upcoming" });
    const bannedOnly = await insertTitle(db, "banned", { status: "upcoming" });
    await toggle(a, recent);
    await db.query(
      `INSERT INTO title_interests (user_id, title_id, created_at) VALUES ($1, $3, now() - interval '20 days'), ($2, $3, now() - interval '20 days')`,
      [a, b, old]
    );
    await toggle(banned, bannedOnly);

    const rows = await runSql<{
      title_id: string;
      total: number;
      recent: number;
    }>(db, buildMostFiredIdsQuery({ limit: 10, isDevMode: false }));
    expect(rows).toEqual([
      { title_id: recent, total: 1, recent: 1 },
      { title_id: old, total: 2, recent: 0 },
    ]);
  });
});

describe("buildInterestCountsQuery", () => {
  it("returns totals and the viewer's own fire", async () => {
    const a = await insertProfile(db, "fg");
    const b = await insertProfile(db, "fh");
    const t = await insertTitle(db, "counted", { status: "upcoming" });
    await toggle(a, t);
    await toggle(b, t);
    const rows = await runSql<{
      title_id: string;
      total: number;
      mine: boolean;
    }>(db, buildInterestCountsQuery({ titleIds: [t], viewerId: a }));
    expect(rows).toEqual([{ title_id: t, total: 2, mine: true }]);
    const guest = await runSql<{ mine: boolean | null }>(
      db,
      buildInterestCountsQuery({ titleIds: [t], viewerId: null })
    );
    expect(guest[0].mine).not.toBe(true);
  });
});
