import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  runSql,
} from "@/features/platform/test-db";
import { buildAwardQuery, buildPurchaseQuery, buildWalletQuery } from "./sql";
import {
  EARN_RULES,
  levelFromExp,
  levelProgress,
  expForLevel,
  SHOP_ITEMS,
} from "./rules";

let db: PGlite;
beforeEach(async () => {
  db = await createPlatformDb();
});

async function balance(userId: string) {
  const r = await db.query<{ exp: number; coins: number; aura: number }>(
    `SELECT exp, coins, aura FROM economy_balances WHERE user_id = $1`,
    [userId]
  );
  return r.rows[0] ?? { exp: 0, coins: 0, aura: 0 };
}

describe("economy awards", () => {
  it("pays once per event and updates the balance in the same statement", async () => {
    const u = await insertProfile(db, "u");
    await runSql(db, buildAwardQuery(u, "review", "review:1"));
    await runSql(db, buildAwardQuery(u, "review", "review:1"));
    expect(await balance(u)).toEqual({ exp: 20, coins: 10, aura: 0 });
    const rows = await db.query(
      `SELECT * FROM economy_ledger WHERE user_id = $1`,
      [u]
    );
    expect(rows.rows).toHaveLength(2);
  });

  it("stops at the daily cap", async () => {
    const u = await insertProfile(db, "u");
    for (let i = 0; i < 5; i++)
      await runSql(db, buildAwardQuery(u, "review", `review:${i}`));
    expect((await balance(u)).exp).toBe(20 * EARN_RULES.review.dailyCap!);
  });

  it("caps are per UTC day: yesterday's awards don't count", async () => {
    const u = await insertProfile(db, "u");
    await db.query(
      `INSERT INTO economy_ledger (user_id, currency, amount, reason, ref_key, created_at)
       VALUES ($1, 'exp', 2, 'daily_visit', '2020-01-01', now() - interval '2 days')`,
      [u]
    );
    const rows = await runSql(
      db,
      buildAwardQuery(u, "daily_visit", "2026-12-09")
    );
    expect(rows).toHaveLength(2);
  });

  it("pays nothing to suspended members", async () => {
    const u = await insertProfile(db, "u", { is_suspended: true });
    const rows = await runSql(db, buildAwardQuery(u, "rate_title", "t1"));
    expect(rows).toEqual([]);
    expect(await balance(u)).toEqual({ exp: 0, coins: 0, aura: 0 });
  });

  it("aura counts each giver once per day", async () => {
    const u = await insertProfile(db, "u");
    await runSql(db, buildAwardQuery(u, "aura_received", "giver-a:2026-12-09"));
    await runSql(db, buildAwardQuery(u, "aura_received", "giver-a:2026-12-09"));
    await runSql(db, buildAwardQuery(u, "aura_received", "giver-b:2026-12-09"));
    expect((await balance(u)).aura).toBe(2);
  });
});

describe("shop purchases", () => {
  it("buys once, takes coins and records the ledger; refuses when short or owned", async () => {
    const u = await insertProfile(db, "u");
    await db.query(
      `INSERT INTO economy_balances (user_id, coins) VALUES ($1, 100)`,
      [u]
    );
    const item = SHOP_ITEMS[0];
    const ok = await runSql<{ coins_left: number }>(
      db,
      buildPurchaseQuery(u, item.key, item.price)
    );
    expect(ok[0].coins_left).toBe(100 - item.price);
    expect(
      await runSql(db, buildPurchaseQuery(u, item.key, item.price))
    ).toEqual([]);
    expect(await runSql(db, buildPurchaseQuery(u, "frame_glow", 1000))).toEqual(
      []
    );
    expect((await balance(u)).coins).toBe(100 - item.price);
    const inv = await db.query(
      `SELECT item_key FROM user_inventory WHERE user_id = $1`,
      [u]
    );
    expect(inv.rows).toEqual([{ item_key: item.key }]);
  });
});

describe("wallet summary", () => {
  it("returns zeros for new members and today's counts per reason", async () => {
    const u = await insertProfile(db, "u");
    const empty = await runSql<{ exp: number; today: Record<string, number> }>(
      db,
      buildWalletQuery(u)
    );
    expect(Number(empty[0].exp)).toBe(0);
    await runSql(db, buildAwardQuery(u, "rate_title", "a"));
    await runSql(db, buildAwardQuery(u, "rate_title", "b"));
    const w = await runSql<{ coins: number; today: Record<string, number> }>(
      db,
      buildWalletQuery(u)
    );
    expect(Number(w[0].coins)).toBe(2);
    expect(w[0].today).toEqual({ rate_title: 2 });
  });
});

describe("levels", () => {
  it("follows 25·(n-1)² EXP per level", () => {
    expect(levelFromExp(0)).toBe(1);
    expect(levelFromExp(24)).toBe(1);
    expect(levelFromExp(25)).toBe(2);
    expect(levelFromExp(100)).toBe(3);
    expect(expForLevel(10)).toBe(2025);
    expect(levelProgress(50)).toMatchObject({
      level: 2,
      current: 25,
      next: 100,
    });
  });
});
