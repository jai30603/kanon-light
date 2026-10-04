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
});
