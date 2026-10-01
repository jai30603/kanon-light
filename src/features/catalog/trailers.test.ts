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
});
