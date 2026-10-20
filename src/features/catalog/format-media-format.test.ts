import { describe, it, expect } from "vitest";
import { formatMediaFormat } from "./queries";
import type * as schema from "@/db/schema";

type TitleRow = typeof schema.titles.$inferSelect;

function createMockRow(overrides: Partial<TitleRow> = {}): TitleRow {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    slug: "sample-slug",
    type: "anime",
    title: "Sample Title",
    titleEnglish: null,
    titleNative: null,
    normalizedTitle: "sample title",
    year: 2024,
    season: null,
    format: null,
    status: "finished",
    episodes: null,
    chapters: null,
    volumes: null,
    durationMinutes: null,
    countryOfOrigin: null,
    ageRating: null,
    synopsis: null,
    synopsisSource: null,
    coverSourceUrl: null,
    sourcePopularityRank: null,
    primarySource: "tenrai",
    isPublishable: true,
    trailerYoutubeId: null,
    trailerFirstSeenAt: null,
    isAdminLocked: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("formatMediaFormat", () => {
  describe("Anime", () => {
    it("shows format and episode count when both exist", () => {
      const row = createMockRow({ type: "anime", format: "TV", episodes: 12 });
      expect(formatMediaFormat(row)).toBe("TV (12 eps)");
    });

    it("shows format alone when count is missing", () => {
      const row = createMockRow({
        type: "anime",
        format: "Movie",
        episodes: null,
      });
      expect(formatMediaFormat(row)).toBe("Movie");
    });

    it("uses fallback 'TV (X eps)' when format is null and episodes exist", () => {
      const row = createMockRow({ type: "anime", format: null, episodes: 24 });
      expect(formatMediaFormat(row)).toBe("TV (24 eps)");
    });

    it("uses fallback 'TV (TBA)' when format is null and episodes are null", () => {
      const row = createMockRow({
        type: "anime",
        format: null,
        episodes: null,
      });
      expect(formatMediaFormat(row)).toBe("TV (TBA)");
    });
  });

  describe("Manga", () => {
    it("shows format and chapter count when both exist", () => {
      const row = createMockRow({
        type: "manga",
        format: "Manga",
        chapters: 120,
      });
      expect(formatMediaFormat(row)).toBe("Manga (120 ch)");
    });

    it("shows format and volume count when chapters are missing", () => {
      const row = createMockRow({
        type: "manga",
        format: "Manga",
        chapters: null,
        volumes: 10,
      });
      expect(formatMediaFormat(row)).toBe("Manga (10 vols)");
    });

    it("shows format alone when count is missing", () => {
      const row = createMockRow({
        type: "manga",
        format: "Manga",
        chapters: null,
        volumes: null,
      });
      expect(formatMediaFormat(row)).toBe("Manga");
    });

    it("uses fallback 'Manga (X ch)' when format is null and chapters exist", () => {
      const row = createMockRow({ type: "manga", format: null, chapters: 80 });
      expect(formatMediaFormat(row)).toBe("Manga (80 ch)");
    });

    it("uses fallback 'Manga (Ongoing)' when format is null and no count exists", () => {
      const row = createMockRow({
        type: "manga",
        format: null,
        chapters: null,
        volumes: null,
      });
      expect(formatMediaFormat(row)).toBe("Manga (Ongoing)");
    });
  });

  describe("Manhwa", () => {
    it("shows format and chapter count when both exist", () => {
      const row = createMockRow({
        type: "manhwa",
        format: "Webtoon",
        chapters: 200,
      });
      expect(formatMediaFormat(row)).toBe("Webtoon (200 ch)");
    });

    it("shows format alone when count is missing", () => {
      const row = createMockRow({
        type: "manhwa",
        format: "Webtoon",
        chapters: null,
      });
      expect(formatMediaFormat(row)).toBe("Webtoon");
    });

    it("uses fallback 'Webtoon (X ch)' when format is null and chapters exist", () => {
      const row = createMockRow({
        type: "manhwa",
        format: null,
        chapters: 150,
      });
      expect(formatMediaFormat(row)).toBe("Webtoon (150 ch)");
    });

    it("uses fallback 'Webtoon (Ongoing)' when format is null and no count exists", () => {
      const row = createMockRow({
        type: "manhwa",
        format: null,
        chapters: null,
        volumes: null,
      });
      expect(formatMediaFormat(row)).toBe("Webtoon (Ongoing)");
    });
  });

  describe("Novel", () => {
    it("shows format and chapter count when both exist (Light Novel)", () => {
      const row = createMockRow({
        type: "novel",
        format: "Light Novel",
        chapters: 55,
      });
      expect(formatMediaFormat(row)).toBe("Light Novel (55 ch)");
    });

    it("shows format and volume count when chapters are missing (Novel)", () => {
      const row = createMockRow({
        type: "novel",
        format: "Novel",
        chapters: null,
        volumes: 8,
      });
      expect(formatMediaFormat(row)).toBe("Novel (8 vols)");
    });

    it("shows format alone when count is missing", () => {
      const row = createMockRow({
        type: "novel",
        format: "Light Novel",
        chapters: null,
        volumes: null,
      });
      expect(formatMediaFormat(row)).toBe("Light Novel");
    });

    it("uses fallback 'Novel (X ch)' when format is null and chapters exist", () => {
      const row = createMockRow({ type: "novel", format: null, chapters: 42 });
      expect(formatMediaFormat(row)).toBe("Novel (42 ch)");
    });

    it("uses fallback 'Novel (Ongoing)' when format is null and no count exists", () => {
      const row = createMockRow({
        type: "novel",
        format: null,
        chapters: null,
        volumes: null,
      });
      expect(formatMediaFormat(row)).toBe("Novel (Ongoing)");
    });
  });
});
