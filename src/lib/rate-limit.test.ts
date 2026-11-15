import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";

let pgliteDb: ReturnType<typeof drizzle<typeof schema>>;

vi.mock("@/db", () => ({
  get db() {
    return pgliteDb;
  },
}));

import { checkRateLimit } from "./rate-limit";

describe("Atomic Rate Limiter (checkRateLimit)", () => {
  let pglite: PGlite;

  beforeEach(async () => {
    vi.unstubAllEnvs();
    pglite = new PGlite();

    await pglite.exec(`
      CREATE TABLE rate_limits (
        key text PRIMARY KEY,
        count integer NOT NULL DEFAULT 1,
        last_request timestamp with time zone NOT NULL DEFAULT now(),
        expires_at timestamp with time zone NOT NULL
      );
    `);

    pgliteDb = drizzle(pglite, { schema });
    vi.stubEnv("DATABASE_URL", "postgres://mock:5432/db");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("handles concurrent calls atomically and never allows more than maxAttempts (PGlite)", async () => {
    const key = "test:concurrency:user1";
    const maxAttempts = 5;

    // Fire 20 parallel calls simultaneously
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        checkRateLimit({
          key,
          maxAttempts,
          windowMs: 60 * 1000,
        })
      )
    );

    const successful = results.filter((r) => r.success);
    const denied = results.filter((r) => !r.success);

    // Exactly 5 allowed, 15 denied
    expect(successful.length).toBe(5);
    expect(denied.length).toBe(15);

    // All denied results should report remaining: 0
    for (const d of denied) {
      expect(d.remaining).toBe(0);
    }
  });

  it("resets count and window once expires_at has passed", async () => {
    const key = "test:window-reset";

    // 1. Consume limit
    const r1 = await checkRateLimit({ key, maxAttempts: 1, windowMs: 10000 });
    expect(r1.success).toBe(true);

    const r2 = await checkRateLimit({ key, maxAttempts: 1, windowMs: 10000 });
    expect(r2.success).toBe(false);

    // 2. Force expires_at to be in the past
    await pglite.exec(
      `UPDATE rate_limits SET expires_at = now() - interval '1 second' WHERE key = '${key}';`
    );

    // 3. Next call should atomically reset
    const r3 = await checkRateLimit({ key, maxAttempts: 2, windowMs: 10000 });
    expect(r3.success).toBe(true);
    expect(r3.remaining).toBe(1);
  });

  it("denies request on DB error in production mode (fail-closed)", async () => {
    vi.stubEnv("NODE_ENV", "production");

    // Drop table to simulate database error
    await pglite.exec(`DROP TABLE rate_limits;`);

    const result = await checkRateLimit({
      key: "test:error:prod",
      maxAttempts: 10,
      windowMs: 60000,
    });

    expect(result.success).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("allows request on DB error outside production (permissive fallback)", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await pglite.exec(`DROP TABLE rate_limits;`);

    const result = await checkRateLimit({
      key: "test:error:dev",
      maxAttempts: 10,
      windowMs: 60000,
    });

    expect(result.success).toBe(true);
    expect(result.remaining).toBe(1);
  });

  it("denies request when DATABASE_URL is missing in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "");

    const result = await checkRateLimit({
      key: "test:missing-db:prod",
      maxAttempts: 10,
      windowMs: 60000,
    });

    expect(result.success).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("allows request when DATABASE_URL is missing outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DATABASE_URL", "");

    const result = await checkRateLimit({
      key: "test:missing-db:dev",
      maxAttempts: 10,
      windowMs: 60000,
    });

    expect(result.success).toBe(true);
  });
});
