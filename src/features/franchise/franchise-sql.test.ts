import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import {
  buildDeleteRelationsQuery,
  buildInsertRelationsQuery,
  buildMarkRelationsCheckedQuery,
  buildPendingRelationTitlesQuery,
  buildRelationsTableExistsQuery,
  parseRelations,
  type ParsedRelation,
} from "./relations";
import { buildFranchiseQuery } from "./sql";

const MIGRATION_0039 = readFileSync(
  path.join(process.cwd(), "drizzle/0039_title_relations.sql"),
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
    CREATE TABLE external_ids (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      provider text NOT NULL,
      external_id text NOT NULL,
      domain text NOT NULL DEFAULT 'screen'
    );
  `);
});

async function apply() {
  await db.exec(MIGRATION_0039);
}

/** A catalog title with a source id. */
async function title(
  slug: string,
  malId: number,
  extra: Parameters<typeof insertTitle>[2] = {}
) {
  const id = await insertTitle(db, slug, extra);
  const domain = (extra.type ?? "anime") === "anime" ? "screen" : "print";
  await db.query(
    `INSERT INTO external_ids (title_id, provider, external_id, domain) VALUES ($1, 'tenrai', $2, $3)`,
    [id, String(malId), domain]
  );
  return id;
}

async function relate(
  titleId: string,
  relation: string,
  malId: number,
  domain: "screen" | "print" = "screen"
) {
  const rows: ParsedRelation[] = [
    { relation, domain, externalId: String(malId), name: "" },
  ];
  await runSql(db, buildInsertRelationsQuery(titleId, rows));
}

const franchise = (titleId: string) =>
  runSql<{ title_id: string; relation: string | null; inverse: boolean }>(
    db,
    buildFranchiseQuery({ titleId, isDevMode: false })
  );

describe("parseRelations", () => {
  it("keeps anime and manga entries, maps domains and drops duplicates", () => {
    expect(
      parseRelations([
        {
          relation: "Sequel",
          entry: [
            { mal_id: 2, type: "anime", name: "Season 2" },
            { mal_id: 2, type: "anime", name: "Season 2" },
          ],
        },
        {
          relation: "Adaptation",
          entry: [{ mal_id: 9, type: "manga", name: "The manga" }],
        },
        { relation: "Other", entry: [{ mal_id: 3, type: "music" }] },
        { relation: " ", entry: [{ mal_id: 4, type: "anime" }] },
        { relation: "Sequel", entry: [{ mal_id: 0, type: "anime" }] },
      ])
    ).toEqual([
      {
        relation: "Sequel",
        domain: "screen",
        externalId: "2",
        name: "Season 2",
      },
      {
        relation: "Adaptation",
        domain: "print",
        externalId: "9",
        name: "The manga",
      },
    ]);
    expect(parseRelations(undefined)).toEqual([]);
  });
});

describe("migration 0039", () => {
  it("is safe to re-run and gives client roles no access", async () => {
    const [before] = await runSql<{ ok: boolean }>(
      db,
      buildRelationsTableExistsQuery()
    );
    expect(before.ok).toBe(false);
    await apply();
    await apply();
    const [after] = await runSql<{ ok: boolean }>(
      db,
      buildRelationsTableExistsQuery()
    );
    expect(after.ok).toBe(true);
    const { rows } = await db.query<{ ok: boolean }>(
      `SELECT has_table_privilege('anon', 'title_relations', 'SELECT') AS ok`
    );
    expect(rows[0].ok).toBe(false);
  });
});

describe("importer relation writes", () => {
  it("lists never-checked titles first and skips recently checked ones", async () => {
    await apply();
    const popular = await title("popular", 1, { popularity: 1 });
    const later = await title("later", 2, { popularity: 50 });
    const checked = await title("checked", 3, { popularity: 2 });
    const stale = await title("stale", 4, { popularity: 3 });
    await runSql(db, buildMarkRelationsCheckedQuery(checked, 0));
    await db.query(
      `INSERT INTO title_relation_checks (title_id, checked_at) VALUES ($1, now() - interval '40 days')`,
      [stale]
    );
    const rows = await runSql<{ title_id: string; external_id: string }>(
      db,
      buildPendingRelationTitlesQuery({ limit: 10 })
    );
    expect(rows.map((r) => r.title_id)).toEqual([popular, later, stale]);
    expect(rows[0].external_id).toBe("1");
  });

  it("replaces a title's relations and records the check", async () => {
    await apply();
    const a = await title("a", 1);
    await relate(a, "Sequel", 2);
    await runSql(db, buildDeleteRelationsQuery(a));
    await relate(a, "Prequel", 5);
    await runSql(db, buildMarkRelationsCheckedQuery(a, 1));
    await runSql(db, buildMarkRelationsCheckedQuery(a, 1));
    const { rows } = await db.query(
      `SELECT relation, related_external_id FROM title_relations`
    );
    expect(rows).toEqual([{ relation: "Prequel", related_external_id: "5" }]);
    const checks = await db.query(
      `SELECT relation_count FROM title_relation_checks`
    );
    expect(checks.rows).toEqual([{ relation_count: 1 }]);
  });
});

describe("buildFranchiseQuery", () => {
  it("walks seasons and adaptations in both directions, in release order", async () => {
    await apply();
    const s1 = await title("s1", 1, { year: 2013 });
    const s2 = await title("s2", 2, { year: 2017 });
    const s3 = await title("s3", 3, { year: 2019 });
    const manga = await title("manga", 10, { year: 2009, type: "manga" });
    const movie = await title("movie", 4, { year: 2015 });
    // Only some links are stored on each side; the walk still finds all.
    await relate(s1, "Sequel", 2);
    await relate(s3, "Prequel", 2);
    await relate(s1, "Adaptation", 10, "print");
    await relate(movie, "Parent Story", 1);

    const rows = await franchise(s2);
    expect(rows.map((r) => r.title_id)).toEqual([s1, movie, s2, s3, manga]);
    const byId = Object.fromEntries(rows.map((r) => [r.title_id, r]));
    expect(byId[s1]).toMatchObject({ relation: "Sequel", inverse: true });
    expect(byId[s3]).toMatchObject({ relation: "Prequel", inverse: true });
    expect(byId[manga].relation).toBeNull();
    expect(byId[s2].relation).toBeNull();
  });

  it("ignores spin-off and character links, hidden titles and promo clips", async () => {
    await apply();
    const main = await title("main", 1);
    const spin = await title("spin", 2);
    const hidden = await title("hidden", 3, { is_publishable: false });
    const pv = await title("pv", 4);
    await db.query(`UPDATE titles SET format = 'PV' WHERE id = $1`, [pv]);
    await relate(main, "Spin-Off", 2);
    await relate(main, "Character", 2);
    await relate(main, "Sequel", 3);
    await relate(main, "Side Story", 4);
    const rows = await franchise(main);
    expect(rows.map((r) => r.title_id)).toEqual([main]);
    void spin;
    void hidden;
  });

  it("stops on loops", async () => {
    await apply();
    const a = await title("loop-a", 1);
    const b = await title("loop-b", 2);
    await relate(a, "Sequel", 2);
    await relate(b, "Sequel", 1);
    const rows = await franchise(a);
    expect(rows.map((r) => r.title_id).sort()).toEqual([a, b].sort());
  });
});
