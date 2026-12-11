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
      "goat",
      "peak",
      "solid",
      "decent",
      "pass",
      "skip",
    ]);
    expect(ordered.map((t) => t.label)).toEqual([
      "GOAT",
      "Peak",
      "Solid",
      "Decent",
      "Pass",
      "Skip",
    ]);
    expect(ordered.map((t) => t.hex)).toEqual([
      "#3DDC84",
      "#B57BFF",
      "#4C9BFF",
      "#F2CC3D",
      "#FF8A3D",
      "#FF5A65",
    ]);
    expect(listVerdictsInOrder("worst").map((t) => t.key)).toEqual([
      "skip",
      "pass",
      "decent",
      "solid",
      "peak",
      "goat",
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
    expect(getVerdictByKey("goat")?.weight).toBe(5);
    expect(getVerdictByKey("skip")?.weight).toBe(0);
  });

  it("maps legacy 4-tier keys and levels to the 6-tier system", () => {
    expect(mapLegacyVerdictKey("masterpiece")).toBe("peak");
    expect(mapLegacyVerdictKey("recommended")).toBe("solid");
    expect(mapLegacyVerdictKey("decent")).toBe("decent");
    expect(mapLegacyVerdictKey("skip")).toBe("skip");

    expect(mapLegacyVerdictLevel(4)).toBe(5);
    expect(mapLegacyVerdictLevel(3)).toBe(4);
    expect(mapLegacyVerdictLevel(2)).toBe(3);
    expect(mapLegacyVerdictLevel(1)).toBe(1);
    expect(getVerdict(99).key).toBe("decent");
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
    const oldStamp = "2024-01-01T00:00:00.000Z";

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
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (user_id, title_id)
      );
      CREATE TABLE public.reviews (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL CHECK (verdict IN (1, 2, 3, 4)),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (user_id, title_id)
      );

      -- Mirror of the updated_at triggers from 0000/0002
      CREATE FUNCTION public.handle_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
      CREATE TRIGGER ratings_updated_at_trigger
        BEFORE UPDATE ON public.ratings
        FOR EACH ROW
        EXECUTE FUNCTION public.handle_updated_at();
      CREATE TRIGGER reviews_updated_at_trigger
        BEFORE UPDATE ON public.reviews
        FOR EACH ROW
        EXECUTE FUNCTION public.handle_updated_at();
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
      INSERT INTO public.ratings (user_id, title_id, verdict, updated_at) VALUES
        ('${u1}', '${titleId}', 1, '${oldStamp}'),
        ('${u2}', '${titleId}', 2, '${oldStamp}'),
        ('${u3}', '${titleId}', 3, '${oldStamp}'),
        ('${u4}', '${titleId}', 4, '${oldStamp}');
      INSERT INTO public.reviews (user_id, title_id, verdict, updated_at) VALUES
        ('${u1}', '${titleId}', 1, '${oldStamp}'),
        ('${u4}', '${titleId}', 4, '${oldStamp}');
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

  it("0036 recounts every summary row after 0034: zeroes stale rows for unrated titles and creates missing rows", async () => {
    const pglite = new PGlite();
    const migrationSql = fs.readFileSync(
      path.join(process.cwd(), "drizzle/0034_six_verdicts.sql"),
      "utf-8"
    );
    const recountSql = fs.readFileSync(
      path.join(process.cwd(), "drizzle/0036_verdict_summary_recount.sql"),
      "utf-8"
    );

    const u1 = "00000000-0000-0000-0000-000000000001";
    const u2 = "00000000-0000-0000-0000-000000000002";
    const rated = "10000000-0000-0000-0000-000000000001";
    const unrated = "10000000-0000-0000-0000-000000000002";
    const missing = "10000000-0000-0000-0000-000000000003";

    await pglite.exec(`
      CREATE TABLE public.profiles (id uuid PRIMARY KEY);
      CREATE TABLE public.titles (id uuid PRIMARY KEY);
      CREATE TABLE public.ratings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES public.profiles(id),
        title_id uuid NOT NULL REFERENCES public.titles(id),
        verdict smallint NOT NULL CHECK (verdict IN (1, 2, 3, 4)),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (user_id, title_id)
      );
      CREATE TABLE public.reviews (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL,
        title_id uuid NOT NULL,
        verdict smallint NOT NULL CHECK (verdict IN (1, 2, 3, 4)),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE FUNCTION public.handle_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
      CREATE TRIGGER ratings_updated_at_trigger
        BEFORE UPDATE ON public.ratings
        FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
      CREATE TRIGGER reviews_updated_at_trigger
        BEFORE UPDATE ON public.reviews
        FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
      CREATE TABLE public.titles_verdict_summary (
        title_id uuid PRIMARY KEY REFERENCES public.titles(id),
        v1_count integer NOT NULL DEFAULT 0,
        v2_count integer NOT NULL DEFAULT 0,
        v3_count integer NOT NULL DEFAULT 0,
        v4_count integer NOT NULL DEFAULT 0,
        total_count integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      INSERT INTO public.profiles (id) VALUES ('${u1}'), ('${u2}');
      INSERT INTO public.titles (id) VALUES ('${rated}'), ('${unrated}'), ('${missing}');
      INSERT INTO public.ratings (user_id, title_id, verdict) VALUES
        ('${u1}', '${rated}', 4),
        ('${u2}', '${rated}', 2),
        ('${u1}', '${missing}', 3);
      -- Drifted rows: wrong counts for a rated title, a stale old-scale
      -- Masterpiece count for a title with no ratings, and no row at all
      -- for the third title.
      INSERT INTO public.titles_verdict_summary (title_id, v1_count, v2_count, v3_count, v4_count, total_count)
      VALUES ('${rated}', 9, 9, 9, 9, 36), ('${unrated}', 0, 0, 0, 1, 1);
    `);

    await pglite.exec(migrationSql);
    await pglite.exec(recountSql);
    // Safe to re-run: a second pass changes nothing.
    await pglite.exec(recountSql);

    const summary = await pglite.query<{
      title_id: string;
      v1_count: number;
      v2_count: number;
      v3_count: number;
      v4_count: number;
      v5_count: number;
      v6_count: number;
      total_count: number;
    }>(
      "SELECT title_id, v1_count, v2_count, v3_count, v4_count, v5_count, v6_count, total_count FROM public.titles_verdict_summary ORDER BY title_id;"
    );
    expect(summary.rows).toEqual([
      // 4 -> 5 (Peak), 2 -> 3 (Decent)
      {
        title_id: rated,
        v1_count: 0,
        v2_count: 0,
        v3_count: 1,
        v4_count: 0,
        v5_count: 1,
        v6_count: 0,
        total_count: 2,
      },
      // Stale v4 (old Masterpiece) must not survive as a new-scale Solid
      {
        title_id: unrated,
        v1_count: 0,
        v2_count: 0,
        v3_count: 0,
        v4_count: 0,
        v5_count: 0,
        v6_count: 0,
        total_count: 0,
      },
      // Missing row is created: 3 -> 4 (Solid)
      {
        title_id: missing,
        v1_count: 0,
        v2_count: 0,
        v3_count: 0,
        v4_count: 1,
        v5_count: 0,
        v6_count: 0,
        total_count: 1,
      },
    ]);

    await pglite.close();
  });

  it("0036 refuses to run before 0034 and changes nothing", async () => {
    const pglite = new PGlite();
    const recountSql = fs.readFileSync(
      path.join(process.cwd(), "drizzle/0036_verdict_summary_recount.sql"),
      "utf-8"
    );
    const title = "10000000-0000-0000-0000-000000000009";
    await pglite.exec(`
      CREATE TABLE public.ratings (title_id uuid NOT NULL, verdict smallint NOT NULL);
      CREATE TABLE public.titles_verdict_summary (
        title_id uuid PRIMARY KEY,
        v1_count integer NOT NULL DEFAULT 0,
        v2_count integer NOT NULL DEFAULT 0,
        v3_count integer NOT NULL DEFAULT 0,
        v4_count integer NOT NULL DEFAULT 0,
        total_count integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      INSERT INTO public.titles_verdict_summary (title_id, v4_count, total_count)
      VALUES ('${title}', 1, 1);
    `);

    await expect(pglite.exec(recountSql)).rejects.toThrow(
      /needs 0034_six_verdicts\.sql applied first/
    );
    await pglite.exec("ROLLBACK;").catch(() => undefined);

    const rows = await pglite.query<{ v4_count: number; total_count: number }>(
      "SELECT v4_count, total_count FROM public.titles_verdict_summary;"
    );
    expect(rows.rows).toEqual([{ v4_count: 1, total_count: 1 }]);

    await pglite.close();
  });

  it("preserves updated_at on existing ratings and reviews and re-enables both updated_at triggers", async () => {
    const pglite = new PGlite();
    const migrationSql = fs.readFileSync(
      path.join(process.cwd(), "drizzle/0034_six_verdicts.sql"),
      "utf-8"
    );
    expect(migrationSql).toContain(
      "DISABLE TRIGGER ratings_updated_at_trigger"
    );
    expect(migrationSql).toContain(
      "DISABLE TRIGGER reviews_updated_at_trigger"
    );
    expect(migrationSql).not.toMatch(/DISABLE TRIGGER ALL/i);

    const u1 = "00000000-0000-0000-0000-000000000001";
    const u2 = "00000000-0000-0000-0000-000000000002";
    const titleId = "10000000-0000-0000-0000-000000000001";
    const oldStamp = "2024-01-01T00:00:00.000Z";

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
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (user_id, title_id)
      );
      CREATE TABLE public.reviews (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL CHECK (verdict IN (1, 2, 3, 4)),
        updated_at timestamptz NOT NULL DEFAULT now(),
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

      CREATE FUNCTION public.handle_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
      CREATE TRIGGER ratings_updated_at_trigger
        BEFORE UPDATE ON public.ratings
        FOR EACH ROW
        EXECUTE FUNCTION public.handle_updated_at();
      CREATE TRIGGER reviews_updated_at_trigger
        BEFORE UPDATE ON public.reviews
        FOR EACH ROW
        EXECUTE FUNCTION public.handle_updated_at();

      INSERT INTO public.profiles (id, username) VALUES
        ('${u1}', 'u1'), ('${u2}', 'u2');
      INSERT INTO public.titles (id, slug) VALUES ('${titleId}', 'test-title');
      INSERT INTO public.ratings (user_id, title_id, verdict, updated_at) VALUES
        ('${u1}', '${titleId}', 1, '${oldStamp}'),
        ('${u2}', '${titleId}', 4, '${oldStamp}');
      INSERT INTO public.reviews (user_id, title_id, verdict, updated_at) VALUES
        ('${u1}', '${titleId}', 3, '${oldStamp}'),
        ('${u2}', '${titleId}', 4, '${oldStamp}');
    `);

    await pglite.exec(migrationSql);

    const ratings = await pglite.query<{
      verdict: number;
      updated_at: Date;
    }>("SELECT verdict, updated_at FROM public.ratings ORDER BY user_id ASC;");
    expect(ratings.rows.map((r) => r.verdict)).toEqual([1, 5]);
    for (const row of ratings.rows) {
      expect(new Date(row.updated_at).toISOString()).toBe(oldStamp);
    }

    const reviews = await pglite.query<{
      verdict: number;
      updated_at: Date;
    }>("SELECT verdict, updated_at FROM public.reviews ORDER BY user_id ASC;");
    expect(reviews.rows.map((r) => r.verdict)).toEqual([4, 5]);
    for (const row of reviews.rows) {
      expect(new Date(row.updated_at).toISOString()).toBe(oldStamp);
    }

    // Both triggers are enabled again ('O' = enabled in origin mode)
    const triggers = await pglite.query<{ tgname: string; tgenabled: string }>(
      `SELECT tgname, tgenabled FROM pg_trigger
       WHERE tgname IN ('ratings_updated_at_trigger', 'reviews_updated_at_trigger')
       ORDER BY tgname;`
    );
    expect(triggers.rows).toEqual([
      { tgname: "ratings_updated_at_trigger", tgenabled: "O" },
      { tgname: "reviews_updated_at_trigger", tgenabled: "O" },
    ]);

    // And they work again: a normal update after the migration bumps updated_at
    await pglite.exec(`
      UPDATE public.ratings SET verdict = 6 WHERE user_id = '${u1}';
      UPDATE public.reviews SET verdict = 6 WHERE user_id = '${u1}';
    `);
    const bumpedRating = await pglite.query<{ updated_at: Date }>(
      `SELECT updated_at FROM public.ratings WHERE user_id = '${u1}';`
    );
    const bumpedReview = await pglite.query<{ updated_at: Date }>(
      `SELECT updated_at FROM public.reviews WHERE user_id = '${u1}';`
    );
    expect(new Date(bumpedRating.rows[0].updated_at).toISOString()).not.toBe(
      oldStamp
    );
    expect(new Date(bumpedReview.rows[0].updated_at).toISOString()).not.toBe(
      oldStamp
    );

    await pglite.close();
  });
});
