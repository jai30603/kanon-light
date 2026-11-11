import { describe, it, expect, vi, beforeEach } from "vitest";
import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { buildTasteEligibilityCondition } from "./eligibility";
import {
  buildTasteRecomputeQuery,
  buildTasteReadQuery,
  getTasteMatches,
  getUnratedTitlesForViewer,
  triggerMatchNotificationsAfterRecompute,
} from "./queries";
import { DEFAULT_TASTE_CIRCLE_CONFIG } from "@/lib/validation/settings";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import { db } from "@/db";

const pgDialect = new PgDialect();

vi.mock("@/features/admin/settings-query", () => ({
  getCachedTasteCircleConfigSetting: vi.fn(),
}));

vi.mock("@/db", () => {
  const mockDb = {
    select: vi.fn(),
    execute: vi.fn(),
    update: vi.fn(),
    transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb(mockDb)
    ),
  };
  return { db: mockDb };
});

describe("Taste Circle SQL Builders & Invariants", () => {
  it("prints and verifies the real .toSQL() for buildTasteEligibilityCondition with parameters", () => {
    const viewerId = "11111111-1111-1111-1111-111111111111";
    const condition = buildTasteEligibilityCondition({ viewerId });
    const query = sql`SELECT * FROM profiles WHERE ${condition}`;
    const { sql: sqlStr, params } = pgDialect.sqlToQuery(query);

    console.log("=== TASTE_ELIGIBILITY_SQL ===");
    console.log(sqlStr);
    console.log("=== TASTE_ELIGIBILITY_PARAMS ===");
    console.log(JSON.stringify(params));

    // Verifies all required conditions are present
    expect(sqlStr).toContain('"profiles"."is_suspended" = $');
    expect(sqlStr).toContain('"profiles"."is_private" = $');
    expect(sqlStr).toContain('"profiles"."taste_circle_opt_out" = $');
    expect(sqlStr).toContain('"profiles"."id" != $');
    expect(sqlStr).toContain('SELECT 1 FROM "blocks"');

    // Verifies parameters
    expect(params).toContain(false); // is_suspended = false, is_private = false, taste_circle_opt_out = false
    expect(params).toContain(viewerId); // viewerId for self and blocks check
  });

  it("prints and verifies the real .toSQL() for buildTasteRecomputeQuery with parameters", () => {
    const viewerId = "11111111-1111-1111-1111-111111111111";
    const recomputeQuery = buildTasteRecomputeQuery(viewerId, false, 5);
    const { sql: sqlStr, params } = pgDialect.sqlToQuery(recomputeQuery);

    console.log("=== TASTE_RECOMPUTE_SQL ===");
    console.log(sqlStr);
    console.log("=== TASTE_RECOMPUTE_PARAMS ===");
    console.log(JSON.stringify(params));

    expect(sqlStr).toContain('INSERT INTO "taste_pair_cache"');
    expect(sqlStr).toContain("t.is_publishable = true");
    expect(sqlStr).toContain("HAVING count(*) >= $");
    expect(sqlStr).toContain("ORDER BY user_a, user_b");
    expect(sqlStr).toContain("ON CONFLICT (user_a, user_b) DO UPDATE SET");
    expect(sqlStr).toContain('DELETE FROM "taste_pair_cache"');
    expect(sqlStr).toContain("(user_a, user_b) NOT IN");
    expect(params).toContain(viewerId);
    expect(params).toContain(5);
  });

  it("prints and verifies the real .toSQL() for buildTasteReadQuery with parameters", () => {
    const viewerId = "11111111-1111-1111-1111-111111111111";
    const eligibility = buildTasteEligibilityCondition({ viewerId });
    const readQuery = buildTasteReadQuery(viewerId, eligibility);
    const { sql: sqlStr, params } = pgDialect.sqlToQuery(readQuery);

    console.log("=== TASTE_READ_SQL ===");
    console.log(sqlStr);
    console.log("=== TASTE_READ_PARAMS ===");
    console.log(JSON.stringify(params));

    expect(sqlStr).toContain('FROM "taste_pair_cache"');
    expect(sqlStr).toContain('INNER JOIN "profiles" ON "profiles"."id" =');
    expect(sqlStr).not.toContain('INNER JOIN "profiles" p');
    expect(sqlStr).toContain("c.user_a = $");
    expect(sqlStr).toContain("c.user_b = $");
    expect(params).toContain(viewerId);
  });
});

describe("getTasteMatches Gate & Return Filtering (Mock-only)", () => {
  const mockedGetConfig = vi.mocked(getCachedTasteCircleConfigSetting);
  const mockedDb = vi.mocked(db);

  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetConfig.mockResolvedValue({
      success: true,
      value: { ...DEFAULT_TASTE_CIRCLE_CONFIG },
    });
  });

  it("returns status: off when master kill switch is disabled", async () => {
    mockedGetConfig.mockResolvedValueOnce({
      success: true,
      value: { ...DEFAULT_TASTE_CIRCLE_CONFIG, enabled: false },
    });

    const res = await getTasteMatches("user-1");
    expect(res).toEqual({ status: "off", reason: "disabled" });
  });

  it("returns status: off when viewer has opted out", async () => {
    // Mock viewer profile select returning opted out
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        where: vi.fn().mockReturnValueOnce({
          limit: vi.fn().mockResolvedValueOnce([
            {
              tasteCircleOptOut: true,
              tasteRatingsChangedAt: new Date(),
              tasteComputedAt: new Date(),
            },
          ]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const res = await getTasteMatches("user-1");
    expect(res).toEqual({ status: "off", reason: "opted_out" });
  });

  it("returns status: locked when ratedCount is below gateRatings", async () => {
    // Mock viewer profile (active, not opted out)
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        where: vi.fn().mockReturnValueOnce({
          limit: vi.fn().mockResolvedValueOnce([
            {
              tasteCircleOptOut: false,
              tasteRatingsChangedAt: new Date(),
              tasteComputedAt: new Date(),
            },
          ]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    // Mock count query returning 3 (gate is 5)
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        innerJoin: vi.fn().mockReturnValueOnce({
          where: vi.fn().mockResolvedValueOnce([{ count: 3 }]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const res = await getTasteMatches("user-1");
    expect(res).toEqual({
      status: "locked",
      ratedCount: 3,
      gate: 5,
      goal: 10,
    });
  });

  it("strictly omits verdicts, library entries, and other user total ratings from match results", async () => {
    // 1. Mock viewer profile (active, computed)
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        where: vi.fn().mockReturnValueOnce({
          limit: vi.fn().mockResolvedValueOnce([
            {
              tasteCircleOptOut: false,
              tasteRatingsChangedAt: new Date(Date.now() - 10000),
              tasteComputedAt: new Date(Date.now()),
            },
          ]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    // 2. Mock viewer count query returning 15 ratings (meets gate of 5)
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        innerJoin: vi.fn().mockReturnValueOnce({
          where: vi.fn().mockResolvedValueOnce([{ count: 15 }]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    // 3. Mock rating distribution query for viewer (balanced: 8 vs 7)
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        innerJoin: vi.fn().mockReturnValueOnce({
          where: vi.fn().mockReturnValueOnce({
            groupBy: vi.fn().mockResolvedValueOnce([
              { verdict: 3, count: 8 },
              { verdict: 4, count: 7 },
            ]),
          }),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    // 4. Mock execute for readQuery
    mockedDb.execute.mockResolvedValueOnce({
      rows: [
        {
          user_a: "user-1",
          user_b: "candidate-2",
          shared_count: 10,
          points: 27, // 90%
          shared_anime: 6,
          points_anime: 16,
          shared_manga: 4,
          points_manga: 11,
          shared_manhwa: 0,
          points_manhwa: 0,
          shared_novel: 0,
          points_novel: 0,
          candidate_id: "candidate-2",
          username: "otakufan",
          display_name: "Otaku Fan",
          avatar_color: "text-cyan",
        },
      ],
    } as unknown as never);

    // 5. Mock rating distribution query for candidate
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        innerJoin: vi.fn().mockReturnValueOnce({
          where: vi.fn().mockReturnValueOnce({
            groupBy: vi.fn().mockResolvedValueOnce([
              { userId: "candidate-2", verdict: 4, count: 6 },
              { userId: "candidate-2", verdict: 3, count: 4 },
            ]),
          }),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const res = await getTasteMatches("user-1");
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.viewerLowVariety).toBe(false);
      expect(res.matches).toHaveLength(1);
      const match = res.matches[0];

      // Verifies allowed fields
      expect(match).toEqual({
        id: "candidate-2",
        username: "otakufan",
        displayName: "Otaku Fan",
        avatarColor: "text-cyan",
        matchPercent: 90,
        sharedCount: 10,
        confidence: "solid",
        lowVariety: false,
        isTasteTwin: false,
        typeBreakdown: {
          anime: { matchPercent: 89, sharedCount: 6 },
          manga: { matchPercent: 92, sharedCount: 4 },
        },
      });

      // Strict privacy assertions: forbidden fields must NOT exist
      const matchObj = match as unknown as Record<string, unknown>;
      expect(matchObj["verdict"]).toBeUndefined();
      expect(matchObj["verdicts"]).toBeUndefined();
      expect(matchObj["ratings"]).toBeUndefined();
      expect(matchObj["totalRatings"]).toBeUndefined();
      expect(matchObj["library"]).toBeUndefined();
      expect(matchObj["libraryItems"]).toBeUndefined();
      expect(matchObj["entries"]).toBeUndefined();
    }
  });

  it("detects viewer low variety when viewer rates mostly one verdict", async () => {
    // 1. Mock viewer profile
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        where: vi.fn().mockReturnValueOnce({
          limit: vi.fn().mockResolvedValueOnce([
            {
              tasteCircleOptOut: false,
              tasteRatingsChangedAt: new Date(Date.now() - 10000),
              tasteComputedAt: new Date(Date.now()),
            },
          ]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    // 2. Mock viewer count query returning 12 ratings
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        innerJoin: vi.fn().mockReturnValueOnce({
          where: vi.fn().mockResolvedValueOnce([{ count: 12 }]),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    // 3. Mock rating distribution query for viewer (11 of 12 are Masterpiece = 91.6% > 80%)
    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        innerJoin: vi.fn().mockReturnValueOnce({
          where: vi.fn().mockReturnValueOnce({
            groupBy: vi.fn().mockResolvedValueOnce([
              { verdict: 4, count: 11 },
              { verdict: 3, count: 1 },
            ]),
          }),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    // 4. Mock execute for readQuery
    mockedDb.execute.mockResolvedValueOnce({
      rows: [],
    } as unknown as never);

    const res = await getTasteMatches("user-1");
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.viewerLowVariety).toBe(true);
    }
  });

  it("getUnratedTitlesForViewer returns unrated publishable titles ordered by popularity rank", async () => {
    const mockTitles = [
      {
        id: "title-1",
        slug: "frieren",
        title: "Frieren: Beyond Journey's End",
        type: "anime",
        year: 2023,
        format: "tv",
        coverImageUrl: null,
      },
    ];

    mockedDb.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValueOnce({
        where: vi.fn().mockReturnValueOnce({
          orderBy: vi.fn().mockReturnValueOnce({
            limit: vi.fn().mockResolvedValueOnce(mockTitles),
          }),
        }),
      }),
    } as unknown as ReturnType<typeof db.select>);

    const res = await getUnratedTitlesForViewer("user-1", { limit: 12 });
    expect(res).toEqual(mockTitles);
  });

  it("triggerMatchNotificationsAfterRecompute returns 0 when notificationsEnabled is false", async () => {
    const res = await triggerMatchNotificationsAfterRecompute({
      viewerId: "user-1",
      upsertedPairs: [
        {
          user_a: "user-1",
          user_b: "user-2",
          is_insert: true,
          shared_count: 10,
          points: 30,
        },
      ],
      config: {
        ...DEFAULT_TASTE_CIRCLE_CONFIG,
        notificationsEnabled: false,
      },
    });
    expect(res).toBe(0);
    expect(mockedDb.execute).not.toHaveBeenCalled();
  });
});
