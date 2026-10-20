import { describe, it, expect, vi } from "vitest";
import { persistTitle } from "../pipeline/persist";
import type { NormalizedTitle } from "../pipeline/normalize";
import * as schema from "../../../src/db/schema/index";

describe("Importer: is_admin_locked Protection", () => {
  const sampleNormalized: NormalizedTitle = {
    slug: "naruto",
    type: "anime",
    title: "Naruto",
    titleEnglish: "Naruto",
    titleNative: "ナルト",
    normalizedTitle: "naruto",
    year: 2002,
    season: "fall",
    status: "finished",
    episodes: 220,
    chapters: null,
    volumes: null,
    durationMinutes: 23,
    countryOfOrigin: "JP",
    ageRating: "PG-13",
    synopsis: "Moments prior to Naruto Uzumaki's birth...",
    synopsisSource: "jikan",
    coverSourceUrl: "https://example.com/naruto.jpg",
    sourcePopularityRank: 5,
    genres: [],
    studios: [],
    people: [],
    altNames: [],
  };

  it("skips updating titles table when target title is is_admin_locked = true", async () => {
    const updateTitleSpy = vi.fn().mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    });

    const mockTx = {
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          onConflictDoUpdate: vi.fn().mockResolvedValue([]),
          onConflictDoNothing: vi.fn().mockResolvedValue([]),
        }),
      }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            // Returns existing title with isAdminLocked = true
            limit: vi.fn().mockResolvedValue([{ isAdminLocked: true }]),
          }),
        }),
      }),
      update: updateTitleSpy,
      delete: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    };

    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ rightsStatus: "permitted" }]),
          }),
        }),
      }),
      transaction: vi.fn().mockImplementation(async (callback) => {
        return callback(mockTx);
      }),
    };

    const result = await persistTitle(mockDb as never, {
      sourceId: "jikan",
      externalId: "20",
      rawPayload: { title: "Naruto", mal_id: 20 },
      normalized: sampleNormalized,
      resolution: {
        type: "EXACT_UPDATE",
        titleId: "locked-title-uuid-1234",
      },
    });

    expect(result.success).toBe(true);
    expect(result.action).toBe("updated");
    // CRITICAL: tx.update(schema.titles) must NOT be invoked because the title is admin-locked!
    expect(updateTitleSpy).not.toHaveBeenCalled();
  });

  it("updates titles table normally when target title is NOT admin-locked (is_admin_locked = false)", async () => {
    const updateTitleSpy = vi.fn().mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    });

    const mockTx = {
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          onConflictDoUpdate: vi.fn().mockResolvedValue([]),
          onConflictDoNothing: vi.fn().mockResolvedValue([]),
        }),
      }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            // Returns existing title with isAdminLocked = false
            limit: vi.fn().mockResolvedValue([{ isAdminLocked: false }]),
          }),
        }),
      }),
      update: updateTitleSpy,
      delete: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    };

    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ rightsStatus: "permitted" }]),
          }),
        }),
      }),
      transaction: vi.fn().mockImplementation(async (callback) => {
        return callback(mockTx);
      }),
    };

    const result = await persistTitle(mockDb as never, {
      sourceId: "jikan",
      externalId: "20",
      rawPayload: { title: "Naruto", mal_id: 20 },
      normalized: sampleNormalized,
      resolution: {
        type: "EXACT_UPDATE",
        titleId: "unlocked-title-uuid-5678",
      },
    });

    expect(result.success).toBe(true);
    expect(result.action).toBe("updated");
    // tx.update(schema.titles) MUST be called because title is not admin-locked
    expect(updateTitleSpy).toHaveBeenCalledWith(schema.titles);
  });

  it("upgrades manga to manhwa when is_admin_locked = false and sets country_of_origin KR", async () => {
    let capturedSet: Record<string, unknown> = {};
    const updateTitleSpy = vi.fn().mockReturnValue({
      set: vi.fn().mockImplementation((setData) => {
        capturedSet = setData;
        return {
          where: vi.fn().mockResolvedValue([]),
        };
      }),
    });

    const mockTx = {
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          onConflictDoUpdate: vi.fn().mockResolvedValue([]),
          onConflictDoNothing: vi.fn().mockResolvedValue([]),
        }),
      }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi
              .fn()
              .mockResolvedValue([
                { isAdminLocked: false, type: "manga", format: "Manga" },
              ]),
          }),
        }),
      }),
      update: updateTitleSpy,
      delete: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    };

    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ rightsStatus: "permitted" }]),
          }),
        }),
      }),
      transaction: vi.fn().mockImplementation(async (callback) => {
        return callback(mockTx);
      }),
    };

    const manhwaNormalized: NormalizedTitle = {
      slug: "solo-leveling",
      type: "manhwa",
      format: "Manhwa",
      title: "Solo Leveling",
      titleEnglish: "Solo Leveling",
      titleNative: "나 혼자만 레벨업",
      normalizedTitle: "solo leveling",
      year: 2018,
      season: null,
      status: "finished",
      episodes: null,
      chapters: 200,
      volumes: 14,
      durationMinutes: null,
      countryOfOrigin: "KR",
      ageRating: null,
      synopsis: "10 years ago...",
      synopsisSource: "tenrai",
      coverSourceUrl: null,
      sourcePopularityRank: 5,
      genres: [],
      studios: [],
      people: [],
      altNames: [],
    };

    const result = await persistTitle(mockDb as never, {
      sourceId: "tenrai",
      externalId: "121496",
      rawPayload: { title: "Solo Leveling", mal_id: 121496 },
      normalized: manhwaNormalized,
      resolution: {
        type: "EXACT_UPDATE",
        titleId: "manga-title-uuid",
      },
    });

    expect(result.success).toBe(true);
    expect(result.action).toBe("updated");
    expect(capturedSet.type).toBe("manhwa");
    expect(capturedSet.countryOfOrigin).toBe("KR");
  });

  it("persists anime and manga sharing MAL ID N under same provider with distinct domain keys", async () => {
    const insertedExternalIds: Array<Record<string, unknown>> = [];
    const insertedTitles: Array<Record<string, unknown>> = [];

    const mockTx = {
      insert: vi.fn().mockImplementation((table) => {
        return {
          values: vi.fn().mockImplementation((vals) => {
            if (table === schema.titles) {
              insertedTitles.push(vals);
              return {
                returning: vi.fn().mockResolvedValue([
                  {
                    id: vals.type === "anime" ? "anime-uuid-1" : "manga-uuid-1",
                  },
                ]),
              };
            }
            if (table === schema.externalIds) {
              insertedExternalIds.push(vals);
            }
            return {
              onConflictDoUpdate: vi.fn().mockResolvedValue([]),
              onConflictDoNothing: vi.fn().mockResolvedValue([]),
            };
          }),
        };
      }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
        }),
      }),
      delete: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    };

    const mockDb = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ rightsStatus: "permitted" }]),
          }),
        }),
      }),
      transaction: vi.fn().mockImplementation(async (callback) => {
        return callback(mockTx);
      }),
    };

    // 1. Persist Anime MAL ID 1 (Cowboy Bebop)
    const animeResult = await persistTitle(mockDb as never, {
      sourceId: "tenrai",
      externalId: "1",
      rawPayload: { title: "Cowboy Bebop", mal_id: 1 },
      normalized: {
        slug: "cowboy-bebop",
        type: "anime",
        title: "Cowboy Bebop",
        titleEnglish: "Cowboy Bebop",
        titleNative: "カウボーイビバップ",
        normalizedTitle: "cowboy bebop",
        year: 1998,
        season: "spring",
        status: "finished",
        episodes: 26,
        chapters: null,
        volumes: null,
        durationMinutes: 24,
        countryOfOrigin: "JP",
        ageRating: "R - 17+",
        synopsis: "In the year 2071...",
        synopsisSource: "tenrai",
        coverSourceUrl: null,
        sourcePopularityRank: 40,
        genres: [],
        studios: [],
        people: [],
        altNames: [],
      },
      resolution: { type: "CREATE_NEW" },
    });

    // 2. Persist Manga MAL ID 1 (Monster) with same provider ("tenrai") and same ID ("1")
    const mangaResult = await persistTitle(mockDb as never, {
      sourceId: "tenrai",
      externalId: "1",
      rawPayload: { title: "Monster", mal_id: 1 },
      normalized: {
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
        synopsis: "Dr. Kenzo Tenma...",
        synopsisSource: "tenrai",
        coverSourceUrl: null,
        sourcePopularityRank: 5,
        genres: [],
        studios: [],
        people: [],
        altNames: [],
      },
      resolution: { type: "CREATE_NEW" },
    });

    expect(animeResult.success).toBe(true);
    expect(animeResult.titleId).toBe("anime-uuid-1");

    expect(mangaResult.success).toBe(true);
    expect(mangaResult.titleId).toBe("manga-uuid-1");

    // Both titles persisted with different IDs
    expect(animeResult.titleId).not.toBe(mangaResult.titleId);

    // Both external_ids rows persisted with their respective domains
    const animeExt = insertedExternalIds.find(
      (e) => e.titleId === "anime-uuid-1"
    );
    const mangaExt = insertedExternalIds.find(
      (e) => e.titleId === "manga-uuid-1"
    );

    expect(animeExt).toBeDefined();
    expect(animeExt?.domain).toBe("screen");
    expect(animeExt?.externalId).toBe("1");
    expect(animeExt?.provider).toBe("tenrai");

    expect(mangaExt).toBeDefined();
    expect(mangaExt?.domain).toBe("print");
    expect(mangaExt?.externalId).toBe("1");
    expect(mangaExt?.provider).toBe("tenrai");
  });
});
