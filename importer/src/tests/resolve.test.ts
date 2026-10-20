import { describe, it, expect, vi } from "vitest";
import { resolveTitle } from "../pipeline/resolve";
import {
  RateLimiter,
  fetchWithRetry,
  type FetchOptions,
} from "../adapters/base";
import type { NormalizedTitle } from "../pipeline/normalize";

type MockDb = Parameters<typeof resolveTitle>[0];

describe("Resolution Logic", () => {
  const sampleNormalized: NormalizedTitle = {
    slug: "attack-on-titan",
    type: "anime",
    title: "Attack on Titan",
    titleEnglish: "Attack on Titan",
    titleNative: "進撃の巨人",
    normalizedTitle: "attack on titan",
    year: 2013,
    season: "spring",
    status: "finished",
    episodes: 25,
    chapters: null,
    volumes: null,
    durationMinutes: 24,
    countryOfOrigin: "JP",
    ageRating: "R - 17+",
    synopsis: "Centuries ago, mankind was slaughtered to near extinction...",
    synopsisSource: "jikan",
    coverSourceUrl: "https://example.com/aot.jpg",
    sourcePopularityRank: 2,
    genres: [{ malId: 1, slug: "action", name: "Action" }],
    studios: [{ malId: 11, slug: "wit-studio", name: "Wit Studio" }],
    people: [],
    altNames: [],
  };

  it("returns EXACT_UPDATE when external_id already exists in same domain", async () => {
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi
                .fn()
                .mockResolvedValue([{ titleId: "uuid-1234", type: "anime" }]),
            }),
          }),
        }),
      }),
    } as unknown as MockDb;

    const result = await resolveTitle(mockDb, {
      normalized: sampleNormalized,
      provider: "jikan",
      externalId: "16498",
    });

    expect(result.type).toBe("EXACT_UPDATE");
    if (result.type === "EXACT_UPDATE") {
      expect(result.titleId).toBe("uuid-1234");
    }
  });

  it("separates screen and print domains: anime MAL ID 1 and manga MAL ID 1 with same provider do NOT cross-match", async () => {
    // DB has anime with MAL ID 1 (Cowboy Bebop)
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi
                .fn()
                .mockResolvedValue([
                  { titleId: "anime-cowboy-bebop-uuid", type: "anime" },
                ]),
            }),
          }),
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]), // fuzzy match finds nothing
          }),
        }),
      }),
    } as unknown as MockDb;

    // Incoming Manga item (Monster) with same provider and same MAL ID 1
    const mangaNormalized: NormalizedTitle = {
      slug: "monster",
      type: "manga",
      title: "Monster",
      titleEnglish: "Monster",
      titleNative: "MONSTER",
      normalizedTitle: "monster",
      year: 1994,
      season: null,
      status: "finished",
      episodes: null,
      chapters: 162,
      volumes: 18,
      durationMinutes: null,
      countryOfOrigin: "JP",
      ageRating: null,
      synopsis: "Kenzou Tenma, a renowned Japanese brain surgeon...",
      synopsisSource: "tenrai",
      coverSourceUrl: null,
      sourcePopularityRank: 5,
      genres: [],
      studios: [],
      people: [],
      altNames: [],
    };

    const result = await resolveTitle(mockDb, {
      normalized: mangaNormalized,
      provider: "tenrai",
      externalId: "1",
    });

    // Must NOT match the anime! Instead creates new title
    expect(result.type).toBe("CREATE_NEW");
  });

  it("resolves novel within print domain: matches existing print title but ignores screen title with same ID", async () => {
    const novelNormalized: NormalizedTitle = {
      slug: "sword-art-online",
      type: "novel",
      format: "Light Novel",
      title: "Sword Art Online",
      titleEnglish: "Sword Art Online",
      titleNative: "ソードアート・オンライン",
      normalizedTitle: "sword art online",
      year: 2009,
      season: null,
      status: "ongoing",
      episodes: null,
      chapters: null,
      volumes: null,
      durationMinutes: null,
      countryOfOrigin: null,
      ageRating: null,
      synopsis: null,
      synopsisSource: "tenrai",
      coverSourceUrl: null,
      sourcePopularityRank: 20,
      genres: [],
      studios: [],
      people: [],
      altNames: [],
    };

    // Case A: DB has an anime with MAL ID 5834 -> Should NOT match
    const mockDbAnime = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi
                .fn()
                .mockResolvedValue([
                  { titleId: "anime-sao-uuid", type: "anime" },
                ]),
            }),
          }),
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
    } as unknown as MockDb;

    const resA = await resolveTitle(mockDbAnime, {
      normalized: novelNormalized,
      provider: "tenrai",
      externalId: "5834",
    });
    expect(resA.type).toBe("CREATE_NEW");

    // Case B: DB has a print entry (manga or novel) with MAL ID 5834 -> EXACT_UPDATE
    const mockDbPrint = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi
                .fn()
                .mockResolvedValue([
                  { titleId: "print-sao-uuid", type: "novel" },
                ]),
            }),
          }),
        }),
      }),
    } as unknown as MockDb;

    const resB = await resolveTitle(mockDbPrint, {
      normalized: novelNormalized,
      provider: "tenrai",
      externalId: "5834",
    });
    expect(resB.type).toBe("EXACT_UPDATE");
    if (resB.type === "EXACT_UPDATE") {
      expect(resB.titleId).toBe("print-sao-uuid");
    }
  });

  it("returns FUZZY_MATCH when exactly one candidate matches normalized_title and year range", async () => {
    let callCount = 0;
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockImplementation(() => {
          callCount++;
          if (callCount <= 2) {
            // step 1 (exact) and step 1b (counterpart)
            return {
              innerJoin: vi.fn().mockReturnValue({
                where: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue([]),
                }),
              }),
            };
          }
          // step 2 (fuzzy)
          return {
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([
                {
                  id: "uuid-matched",
                  title: "Attack on Titan",
                  year: 2013,
                  slug: "attack-on-titan",
                },
              ]),
            }),
          };
        }),
      }),
    } as unknown as MockDb;

    const result = await resolveTitle(mockDb, {
      normalized: sampleNormalized,
      provider: "jikan",
      externalId: "99999",
    });

    expect(result.type).toBe("FUZZY_MATCH");
    if (result.type === "FUZZY_MATCH") {
      expect(result.titleId).toBe("uuid-matched");
    }
  });

  it("returns AMBIGUOUS when multiple candidate matches exist", async () => {
    let callCount = 0;
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockImplementation(() => {
          callCount++;
          if (callCount <= 2) {
            return {
              innerJoin: vi.fn().mockReturnValue({
                where: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue([]),
                }),
              }),
            };
          }
          return {
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([
                {
                  id: "uuid-1",
                  title: "Attack on Titan",
                  year: 2013,
                  slug: "attack-on-titan-1",
                },
                {
                  id: "uuid-2",
                  title: "Attack on Titan",
                  year: 2014,
                  slug: "attack-on-titan-2",
                },
              ]),
            }),
          };
        }),
      }),
    } as unknown as MockDb;

    const result = await resolveTitle(mockDb, {
      normalized: sampleNormalized,
      provider: "jikan",
      externalId: "99999",
    });

    expect(result.type).toBe("AMBIGUOUS");
  });

  it("deduplicates across providers: title imported via jikan, then resolved via tenrai with same MAL ID and media type returns EXACT_UPDATE", async () => {
    let callCount = 0;
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockImplementation(() => {
          callCount++;
          if (callCount === 1) {
            // Step 1: exact (tenrai, '16498') -> not found
            return {
              innerJoin: vi.fn().mockReturnValue({
                where: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue([]),
                }),
              }),
            };
          }
          // Step 1b: counterpart (jikan, '16498') inner joined to titles
          return {
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([
                  {
                    titleId: "uuid-jikan-canonical",
                    type: "anime",
                  },
                ]),
              }),
            }),
          };
        }),
      }),
    } as unknown as MockDb;

    const result = await resolveTitle(mockDb, {
      normalized: sampleNormalized,
      provider: "tenrai",
      externalId: "16498",
    });

    expect(result.type).toBe("EXACT_UPDATE");
    if (result.type === "EXACT_UPDATE") {
      expect(result.titleId).toBe("uuid-jikan-canonical");
    }
  });

  it("handles manhwa/manga media type compatibility during cross-provider resolution", async () => {
    let callCount = 0;
    const manhwaNormalized: NormalizedTitle = {
      ...sampleNormalized,
      type: "manhwa",
      countryOfOrigin: "KR",
    };

    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockImplementation(() => {
          callCount++;
          if (callCount === 1) {
            return {
              innerJoin: vi.fn().mockReturnValue({
                where: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue([]),
                }),
              }),
            };
          }
          return {
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([
                  {
                    titleId: "uuid-manhwa-canonical",
                    type: "manhwa",
                  },
                ]),
              }),
            }),
          };
        }),
      }),
    } as unknown as MockDb;

    const result = await resolveTitle(mockDb, {
      normalized: manhwaNormalized,
      provider: "tenrai",
      externalId: "121496",
    });

    expect(result.type).toBe("EXACT_UPDATE");
    if (result.type === "EXACT_UPDATE") {
      expect(result.titleId).toBe("uuid-manhwa-canonical");
    }
  });

  it("returns CREATE_NEW when no external id or candidate title matches", async () => {
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([]),
            }),
          }),
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
    } as unknown as MockDb;

    const result = await resolveTitle(mockDb, {
      normalized: sampleNormalized,
      provider: "jikan",
      externalId: "99999",
    });

    expect(result.type).toBe("CREATE_NEW");
  });
});

describe("Rate Limiter & Retry Logic", () => {
  it("respects token bucket rate limiting", async () => {
    const limiter = new RateLimiter({
      maxTokens: 5,
      refillIntervalMs: 100,
      maxPerMinute: 60,
    });
    const start = Date.now();
    await limiter.acquire();
    await limiter.acquire();
    const duration = Date.now() - start;
    expect(duration).toBeLessThan(150);
  });

  it("retries on 429 / 503 HTTP responses with backoff", async () => {
    let attempts = 0;
    const mockFetch = vi.fn().mockImplementation(async () => {
      attempts++;
      if (attempts < 3) {
        return new Response(JSON.stringify({ error: "Rate limited" }), {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    global.fetch = mockFetch;

    const fetchOpts: FetchOptions = {
      maxRetries: 3,
    };

    const res = await fetchWithRetry<{ success: boolean }>(
      "https://api.jikan.moe/v4/anime/1",
      fetchOpts
    );

    expect(res).toEqual({ success: true });
    expect(attempts).toBe(3);
  });
});
