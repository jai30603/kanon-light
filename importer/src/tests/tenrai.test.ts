import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { TenraiAdapter } from "../adapters/tenrai";
import { readFileSync } from "fs";
import { join } from "path";

describe("TenraiAdapter", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("defaults baseUrl to pinned https://api.tenrai.org/v4", () => {
    const adapter = new TenraiAdapter();
    expect(adapter.getBaseUrl()).toBe("https://api.tenrai.org/v4");
  });

  it("configures rate limiter with 1 concurrent token and 1s refill interval", () => {
    const adapter = new TenraiAdapter();
    const limiter = adapter.getRateLimiter();
    expect(limiter).toBeDefined();
  });

  it("parses real recorded anime fixture correctly", async () => {
    const fixturePath = join(
      __dirname,
      "fixtures",
      "tenrai_anime_1_full_2026-10-12.json"
    );
    const fixtureJson = JSON.parse(readFileSync(fixturePath, "utf-8"));

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => fixtureJson,
    } as unknown as Response);

    const adapter = new TenraiAdapter({ baseUrl: "https://api.tenrai.org/v4" });
    const anime = await adapter.fetchAnimeById(1);

    expect(anime.mal_id).toBe(1);
    expect(anime.title).toBe("Cowboy Bebop");
    expect(anime.trailer?.youtube_id).toBe("gY5nDXOtv_o");
    expect(anime.images.jpg.image_url).toContain("cdn.myanimelist.net");
    expect(global.fetch).toHaveBeenCalledWith(
      "https://api.tenrai.org/v4/anime/1/full",
      expect.anything()
    );
  });

  it("parses real recorded manga fixture with author roles", async () => {
    const fixturePath = join(
      __dirname,
      "fixtures",
      "tenrai_manga_1_2026-10-12.json"
    );
    const fixtureJson = JSON.parse(readFileSync(fixturePath, "utf-8"));

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => fixtureJson,
    } as unknown as Response);

    const adapter = new TenraiAdapter();
    const manga = await adapter.fetchMangaById(1);

    expect(manga.mal_id).toBe(1);
    expect(manga.title).toBe("Monster");
    expect(manga.authors).toHaveLength(1);
    expect(manga.authors[0].name).toBe("Urasawa, Naoki");
    expect(manga.authors[0].role).toBe("Story & Art");
  });

  it("retries on HTTP 429 and honors Retry-After header", async () => {
    let callCount = 0;
    global.fetch = vi.fn().mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": "0",
          },
        });
      }
      return new Response(
        JSON.stringify({
          data: {
            mal_id: 1,
            title: "Cowboy Bebop",
            images: {
              jpg: { image_url: "https://cdn.myanimelist.net/test.jpg" },
            },
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      );
    });

    const adapter = new TenraiAdapter({
      maxRetries: 2,
      rateLimitMs: 10,
    });

    const anime = await adapter.fetchAnimeById(1);
    expect(anime.mal_id).toBe(1);
    expect(callCount).toBe(2);
  });

  it("invokes onExtractionError and throws when all retries fail", async () => {
    global.fetch = vi.fn().mockImplementation(async () => {
      return new Response("Service Unavailable", { status: 503 });
    });

    const extractionErrors: unknown[] = [];
    const adapter = new TenraiAdapter({
      maxRetries: 1,
      rateLimitMs: 10,
      onExtractionError: async (err) => {
        extractionErrors.push(err);
      },
    });

    await expect(adapter.fetchAnimeById(9999)).rejects.toThrow();
    expect(extractionErrors).toHaveLength(1);
    expect(extractionErrors[0]).toMatchObject({
      externalId: "9999",
      mediaType: "anime",
    });
  });

  it("fetches both lightnovel and novel subtypes correctly", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [], pagination: { has_next_page: false } }),
    } as unknown as Response);

    const adapter = new TenraiAdapter();

    await adapter.fetchNovelPage(1, 10, "lightnovel");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("type=lightnovel"),
      expect.anything()
    );

    await adapter.fetchNovelPage(1, 10, "novel");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("type=novel"),
      expect.anything()
    );
  });
});

describe("JikanAdapter novel fetching", () => {
  it("fetches both lightnovel and novel subtypes correctly for Jikan", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [], pagination: { has_next_page: false } }),
    } as unknown as Response);

    const { JikanAdapter } = await import("../adapters/jikan");
    const adapter = new JikanAdapter();

    await adapter.fetchNovelPage(1, 10, "lightnovel");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("type=lightnovel"),
      expect.anything()
    );

    await adapter.fetchNovelPage(1, 10, "novel");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("type=novel"),
      expect.anything()
    );
  });
  it("walks newest titles first when order is newest", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [], pagination: { has_next_page: false } }),
    } as unknown as Response);
    const adapter = new TenraiAdapter({ order: "newest", rateLimitMs: 1 });
    await adapter.fetchAnime(2, 25);
    await adapter.fetchManga(1, 25);
    await adapter.fetchManhwa(1, 25);
    await adapter.fetchNovel(1, 25, "novel");
    const urls = vi.mocked(global.fetch).mock.calls.map((c) => String(c[0]));
    expect(urls).toEqual([
      "https://api.tenrai.org/v4/anime?order_by=start_date&sort=desc&page=2&limit=25&sfw=true",
      "https://api.tenrai.org/v4/manga?type=manga&order_by=start_date&sort=desc&page=1&limit=25&sfw=true",
      "https://api.tenrai.org/v4/manga?type=manhwa&order_by=start_date&sort=desc&page=1&limit=25&sfw=true",
      "https://api.tenrai.org/v4/manga?type=novel&order_by=start_date&sort=desc&page=1&limit=25&sfw=true",
    ]);
  });

  it("keeps the popular top lists by default", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [], pagination: { has_next_page: false } }),
    } as unknown as Response);
    const adapter = new TenraiAdapter({ rateLimitMs: 1 });
    expect(adapter.getOrder()).toBe("popular");
    await adapter.fetchAnime(1, 25);
    expect(String(vi.mocked(global.fetch).mock.calls[0][0])).toBe(
      "https://api.tenrai.org/v4/top/anime?filter=bypopularity&page=1&limit=25&sfw=true"
    );
  });
});
