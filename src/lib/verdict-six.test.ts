import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import {
  VERDICT_TIERS,
  listVerdictsInOrder,
  getVerdictByKey,
  mapLegacyVerdictKey,
  mapLegacyVerdictLevel,
  calculateVerdictScore,
  getVerdict,
} from "./verdict-config";

describe("Six-Verdict System Configuration & Migration", () => {
  it("lists all 6 tiers in exact best-to-worst order with expected keys, labels, and hexes", () => {
    const ordered = listVerdictsInOrder("best");
    expect(ordered).toHaveLength(6);
    expect(ordered.map((t) => t.key)).toEqual([
      "goated",
      "masterpiece",
      "solid",
      "one_time",
      "not_for_me",
      "skip",
    ]);
    expect(ordered.map((t) => t.label)).toEqual([
      "Goated",
      "Masterpiece",
      "Solid",
      "One Time",
      "Not for Me",
      "Skip",
    ]);
    expect(ordered.map((t) => t.hex)).toEqual([
      "#FFD166",
      "#C9B8FF",
      "#86CBFF",
      "#BDC5D3",
      "#F5AA74",
      "#F07478",
    ]);
    expect(listVerdictsInOrder("worst").map((t) => t.key)).toEqual([
      "skip",
      "not_for_me",
      "one_time",
      "solid",
      "masterpiece",
      "goated",
    ]);
  });

  it("assigns strictly monotonic weights and distinct icons to all 6 tiers", () => {
    const icons = new Set(VERDICT_TIERS.map((t) => t.icon));
    expect(icons.size).toBe(6);

    for (let i = 0; i < VERDICT_TIERS.length - 1; i++) {
      expect(VERDICT_TIERS[i].weight).toBeGreaterThan(
        VERDICT_TIERS[i + 1].weight
      );
      expect(VERDICT_TIERS[i].level).toBeGreaterThan(
        VERDICT_TIERS[i + 1].level
      );
    }
    expect(getVerdictByKey("goated")?.weight).toBe(5);
    expect(getVerdictByKey("skip")?.weight).toBe(0);
  });

  it("maps legacy 4-tier keys and levels to the 6-tier system", () => {
    expect(mapLegacyVerdictKey("masterpiece")).toBe("masterpiece");
    expect(mapLegacyVerdictKey("recommended")).toBe("solid");
    expect(mapLegacyVerdictKey("decent")).toBe("one_time");
    expect(mapLegacyVerdictKey("skip")).toBe("skip");

    expect(mapLegacyVerdictLevel(4)).toBe(5);
    expect(mapLegacyVerdictLevel(3)).toBe(4);
    expect(mapLegacyVerdictLevel(2)).toBe(3);
    expect(mapLegacyVerdictLevel(1)).toBe(1);
    expect(getVerdict(99).key).toBe("one_time");
  });

  it("calculates aggregate 0..10 score cleanly including zero-count distributions", () => {
    expect(calculateVerdictScore({})).toBe(0);
    expect(calculateVerdictScore({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 })).toBe(
      0
    );
    expect(calculateVerdictScore({ 1: 10 })).toBe(0);
    expect(calculateVerdictScore({ 6: 10 })).toBe(10);
    expect(calculateVerdictScore({ 4: 10 })).toBe(6);
    expect(calculateVerdictScore({ 1: 1, 6: 1 })).toBe(5);
  });

  it("checks that 0034_six_verdicts.sql file text contains expected columns, CHECK clause, remapping CASEs, and trigger function", () => {
    const migrationPath = path.join(
      process.cwd(),
      "drizzle/0034_six_verdicts.sql"
    );
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, "utf-8");

    expect(sql).toContain("v5_count");
    expect(sql).toContain("v6_count");
    expect(sql).toContain("verdict IN (1, 2, 3, 4, 5, 6)");
    expect(sql).toContain("WHEN 4 THEN 5");
    expect(sql).toContain("WHEN 3 THEN 4");
    expect(sql).toContain("WHEN 2 THEN 3");
    expect(sql).toContain("WHEN 1 THEN 1");
    expect(sql).toContain("handle_verdict_summary_update");
  });

  it("remaps old 1..4 verdicts to 1, 3, 4, 5 without collisions in a PGlite scratch table", async () => {
    const pglite = new PGlite();
    await pglite.exec(`
      CREATE TABLE scratch_verdicts (
        id int PRIMARY KEY,
        verdict smallint NOT NULL
      );
      INSERT INTO scratch_verdicts (id, verdict) VALUES
        (1, 1),
        (2, 2),
        (3, 3),
        (4, 4);

      UPDATE scratch_verdicts
      SET verdict = CASE verdict
        WHEN 4 THEN 5
        WHEN 3 THEN 4
        WHEN 2 THEN 3
        WHEN 1 THEN 1
        ELSE verdict
      END;
    `);

    const res = await pglite.query<{ id: number; verdict: number }>(
      "SELECT id, verdict FROM scratch_verdicts ORDER BY id ASC;"
    );
    expect(res.rows).toEqual([
      { id: 1, verdict: 1 },
      { id: 2, verdict: 3 },
      { id: 3, verdict: 4 },
      { id: 4, verdict: 5 },
    ]);
    const uniqueTargets = new Set(res.rows.map((r) => r.verdict));
    expect(uniqueTargets.size).toBe(4);
    await pglite.close();
  });

  it("executes 0034_six_verdicts.sql idempotently a second time in PGlite with unchanged data and counts", async () => {
    const pglite = new PGlite();
    const migrationSql = fs.readFileSync(
      path.join(process.cwd(), "drizzle/0034_six_verdicts.sql"),
      "utf-8"
    );

    const u1 = "00000000-0000-0000-0000-000000000001";
    const u2 = "00000000-0000-0000-0000-000000000002";
    const u3 = "00000000-0000-0000-0000-000000000003";
    const u4 = "00000000-0000-0000-0000-000000000004";
    const titleId = "10000000-0000-0000-0000-000000000001";

    await pglite.exec(`
      CREATE TABLE public.profiles (
        id uuid PRIMARY KEY,
        username text NOT NULL,
        taste_ratings_changed_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.titles (
        id uuid PRIMARY KEY,
        slug text NOT NULL
      );
      CREATE TABLE public.ratings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL CHECK (verdict IN (1, 2, 3, 4)),
        UNIQUE (user_id, title_id)
      );
      CREATE TABLE public.reviews (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL CHECK (verdict IN (1, 2, 3, 4)),
        UNIQUE (user_id, title_id)
      );
      CREATE TABLE public.titles_verdict_summary (
        title_id uuid PRIMARY KEY REFERENCES public.titles(id) ON DELETE CASCADE,
        v1_count integer NOT NULL DEFAULT 0,
        v2_count integer NOT NULL DEFAULT 0,
        v3_count integer NOT NULL DEFAULT 0,
        v4_count integer NOT NULL DEFAULT 0,
        total_count integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.taste_pair_cache (
        user_a uuid NOT NULL,
        user_b uuid NOT NULL,
        shared_count integer NOT NULL DEFAULT 0,
        points integer NOT NULL DEFAULT 0,
        PRIMARY KEY (user_a, user_b)
      );

      INSERT INTO public.profiles (id, username) VALUES
        ('${u1}', 'u1'), ('${u2}', 'u2'), ('${u3}', 'u3'), ('${u4}', 'u4');
      INSERT INTO public.titles (id, slug) VALUES ('${titleId}', 'test-title');
      INSERT INTO public.ratings (user_id, title_id, verdict) VALUES
        ('${u1}', '${titleId}', 1),
        ('${u2}', '${titleId}', 2),
        ('${u3}', '${titleId}', 3),
        ('${u4}', '${titleId}', 4);
      INSERT INTO public.reviews (user_id, title_id, verdict) VALUES
        ('${u1}', '${titleId}', 1),
        ('${u4}', '${titleId}', 4);
      INSERT INTO public.titles_verdict_summary (title_id, v1_count, v2_count, v3_count, v4_count, total_count)
      VALUES ('${titleId}', 1, 1, 1, 1, 4);
      INSERT INTO public.taste_pair_cache (user_a, user_b, shared_count, points)
      VALUES ('${u1}', '${u2}', 5, 15);
    `);

    // First execution of 0034_six_verdicts.sql
    await pglite.exec(migrationSql);

    const ratingsAfterFirst = await pglite.query<{
      user_id: string;
      verdict: number;
    }>("SELECT user_id, verdict FROM public.ratings ORDER BY user_id ASC;");
    expect(ratingsAfterFirst.rows).toEqual([
      { user_id: u1, verdict: 1 },
      { user_id: u2, verdict: 3 },
      { user_id: u3, verdict: 4 },
      { user_id: u4, verdict: 5 },
    ]);

    const summaryAfterFirst = await pglite.query<{
      v1_count: number;
      v2_count: number;
      v3_count: number;
      v4_count: number;
      v5_count: number;
      v6_count: number;
      total_count: number;
    }>(
      "SELECT v1_count, v2_count, v3_count, v4_count, v5_count, v6_count, total_count FROM public.titles_verdict_summary;"
    );
    expect(summaryAfterFirst.rows).toEqual([
      {
        v1_count: 1,
        v2_count: 0,
        v3_count: 1,
        v4_count: 1,
        v5_count: 1,
        v6_count: 0,
        total_count: 4,
      },
    ]);

    const cacheAfterFirst = await pglite.query(
      "SELECT * FROM public.taste_pair_cache;"
    );
    expect(cacheAfterFirst.rows).toHaveLength(0);

    // Second execution of 0034_six_verdicts.sql (idempotency check)
    await expect(pglite.exec(migrationSql)).resolves.toBeDefined();

    const ratingsAfterSecond = await pglite.query<{
      user_id: string;
      verdict: number;
    }>("SELECT user_id, verdict FROM public.ratings ORDER BY user_id ASC;");
    expect(ratingsAfterSecond.rows).toEqual(ratingsAfterFirst.rows);

    const summaryAfterSecond = await pglite.query<{
      v1_count: number;
      v2_count: number;
      v3_count: number;
      v4_count: number;
      v5_count: number;
      v6_count: number;
      total_count: number;
    }>(
      "SELECT v1_count, v2_count, v3_count, v4_count, v5_count, v6_count, total_count FROM public.titles_verdict_summary;"
    );
    expect(summaryAfterSecond.rows).toEqual(summaryAfterFirst.rows);

    await pglite.close();
  });
});
