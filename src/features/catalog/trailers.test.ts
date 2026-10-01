import { describe, it, expect } from "vitest";

describe("Trailers Query & Filtering Logic", () => {
  it("filters titles with valid trailer IDs", () => {
    const mockTitles = [
      { id: "1", title: "FMA", trailerYoutubeId: "1ac3_YdSSy0", type: "anime" },
      {
        id: "2",
        title: "Solo Leveling",
        trailerYoutubeId: null,
        type: "manhwa",
      },
      {
        id: "3",
        title: "Steins;Gate",
        trailerYoutubeId: "27OZc-ku6is",
        type: "anime",
      },
    ];

    const withTrailers = mockTitles.filter((t) => Boolean(t.trailerYoutubeId));
    expect(withTrailers).toHaveLength(2);
    expect(withTrailers.map((t) => t.id)).toEqual(["1", "3"]);
  });

  it("applies media type filter correctly", () => {
    const mockTitles = [
      { id: "1", title: "FMA", trailerYoutubeId: "1ac3_YdSSy0", type: "anime" },
      {
        id: "2",
        title: "Manga Trailer Test",
        trailerYoutubeId: "abc12345678",
        type: "manga",
      },
    ];

    const animeOnly = mockTitles.filter(
      (t) => Boolean(t.trailerYoutubeId) && t.type === "anime"
    );
    expect(animeOnly).toHaveLength(1);
    expect(animeOnly[0].title).toBe("FMA");

    const manhwaOnly = mockTitles.filter(
      (t) => Boolean(t.trailerYoutubeId) && t.type === "manhwa"
    );
    expect(manhwaOnly).toHaveLength(0);
  });

  it("qualifies titles within 30-day new-release window", () => {
    const now = new Date();
    const twentyDaysAgo = new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000);
    const fortyDaysAgo = new Date(now.getTime() - 40 * 24 * 60 * 60 * 1000);

    const mockTitles = [
      {
        id: "1",
        title: "Recent Release",
        trailerYoutubeId: "abc12345678",
        trailerFirstSeenAt: twentyDaysAgo.toISOString(),
      },
      {
        id: "2",
        title: "Older Release",
        trailerYoutubeId: "def12345678",
        trailerFirstSeenAt: fortyDaysAgo.toISOString(),
      },
      {
        id: "3",
        title: "Fresh Import Fallback",
        trailerYoutubeId: "ghi12345678",
        trailerFirstSeenAt: null,
        createdAt: now.toISOString(),
      },
    ];

    const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    const newReleases = mockTitles.filter((t) => {
      if (!t.trailerYoutubeId) return false;
      const seenDate = new Date(
        t.trailerFirstSeenAt ||
          ("createdAt" in t && t.createdAt ? t.createdAt : now.toISOString())
      );
      return seenDate.getTime() >= thirtyDaysAgoMs;
    });

    expect(newReleases).toHaveLength(2);
    expect(newReleases.map((r) => r.id)).toEqual(["1", "3"]);
  });
});
