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

  it("returns EXACT_UPDATE when external_id already exists", async () => {
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ titleId: "uuid-1234" }]),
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

  it("returns FUZZY_MATCH when exactly one candidate matches normalized_title and year range", async () => {
    let callCount = 0;
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockImplementation(() => {
              callCount++;
              if (callCount === 1) return Promise.resolve([]); // external_ids search returns empty
              return Promise.resolve([
                {
                  id: "uuid-matched",
                  title: "Attack on Titan",
                  year: 2013,
                  slug: "attack-on-titan",
                },
              ]);
            }),
          }),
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
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockImplementation(() => {
              callCount++;
              if (callCount === 1) return Promise.resolve([]);
              return Promise.resolve([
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
              ]);
            }),
          }),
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

  it("returns CREATE_NEW when no external id or candidate title matches", async () => {
    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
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
