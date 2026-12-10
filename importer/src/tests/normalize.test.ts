import { describe, it, expect, vi } from "vitest";
import {
  normalizeAnime,
  normalizeManga,
  generateSlug,
  positiveRank,
  normalizeTitleString,
  type JikanAnimeItem,
  type JikanMangaItem,
} from "../pipeline/normalize";

describe("Normalization & Adult Content Filtering", () => {
  it("normalizes title strings (lowercase, unaccented, stripped punctuation)", () => {
    expect(normalizeTitleString("Frieren: Beyond Journey's End!")).toBe(
      "frieren beyond journeys end"
    );
    expect(normalizeTitleString("Pokémon: Indigo League")).toBe(
      "pokemon indigo league"
    );
    expect(
      normalizeTitleString(
        "KonoSuba: God's Blessing on This Wonderful World! 2"
      )
    ).toBe("konosuba gods blessing on this wonderful world 2");
  });

  it("generates clean URL slugs", () => {
    expect(generateSlug("Steins;Gate 0")).toBe("steins-gate-0");
    expect(
      generateSlug("Attack on Titan: Final Season - The Final Chapters")
    ).toBe("attack-on-titan-final-season-the-final-chapters");
    expect(generateSlug("Solo Leveling (KR)")).toBe("solo-leveling-kr");
  });

  it("correctly maps anime fields", () => {
    const mockAnime = {
      mal_id: 52991,
      title: "Sousou no Frieren",
      title_english: "Frieren: Beyond Journey's End",
      title_japanese: "葬送のフリーレン",
      type: "TV",
      episodes: 28,
      status: "Finished Airing",
      year: 2023,
      season: "fall",
      duration: "24 min per ep",
      rating: "PG-13 - Teens 13 or older",
      synopsis:
        "During their decade-long quest, the hero party defeated the Demon King...",
      popularity: 1,
      genres: [
        { mal_id: 2, name: "Adventure", type: "anime", url: "" },
        { mal_id: 10, name: "Fantasy", type: "anime", url: "" },
      ],
      studios: [{ mal_id: 11, name: "Madhouse", type: "anime", url: "" }],
      images: {
        jpg: {
          image_url: "https://cdn.myanimelist.net/images/anime/1015/138006.jpg",
          small_image_url: "",
          large_image_url:
            "https://cdn.myanimelist.net/images/anime/1015/138006l.jpg",
        },
      },
    } as unknown as JikanAnimeItem;

    const normalized = normalizeAnime(mockAnime);
    expect(normalized).not.toBeNull();
    expect(normalized?.type).toBe("anime");
    expect(normalized?.title).toBe("Sousou no Frieren");
    expect(normalized?.titleEnglish).toBe("Frieren: Beyond Journey's End");
    expect(normalized?.normalizedTitle).toBe("sousou no frieren");
    expect(normalized?.year).toBe(2023);
    expect(normalized?.season).toBe("fall");
    expect(normalized?.status).toBe("finished");
    expect(normalized?.episodes).toBe(28);
    expect(normalized?.durationMinutes).toBe(24);
    expect(normalized?.countryOfOrigin).toBe("JP");
    expect(normalized?.genres).toHaveLength(2);
    expect(normalized?.studios).toHaveLength(1);
    expect(normalized?.studios[0].name).toBe("Madhouse");
    expect(normalized?.sourcePopularityRank).toBe(1);
  });

  it("correctly maps manhwa vs manga origin countries and types", () => {
    const mockManhwa = {
      mal_id: 121496,
      title: "Solo Leveling",
      title_english: "Solo Leveling",
      title_japanese: "나 혼자만 레벨업",
      type: "Manhwa",
      chapters: 200,
      volumes: 14,
      status: "Finished",
      published: { prop: { from: { year: 2018, month: 3, day: 4 } } },
      synopsis: "10 years ago, after the Gate opened...",
      popularity: 5,
      genres: [
        { mal_id: 1, name: "Action", type: "manga", url: "" },
        { mal_id: 10, name: "Fantasy", type: "manga", url: "" },
      ],
      authors: [{ mal_id: 48937, name: "Chugong", type: "people", url: "" }],
      images: {
        jpg: {
          image_url: "https://example.com/sl.jpg",
          small_image_url: "",
          large_image_url: "https://example.com/sl.jpg",
        },
      },
    } as unknown as JikanMangaItem;

    const normalized = normalizeManga(mockManhwa, "manhwa");
    expect(normalized).not.toBeNull();
    expect(normalized?.type).toBe("manhwa");
    expect(normalized?.countryOfOrigin).toBe("KR");
    expect(normalized?.year).toBe(2018);
    expect(normalized?.people).toHaveLength(1);
    expect(normalized?.people[0].name).toBe("Chugong");
  });

  it("filters out adult / hentai / erotica content", () => {
    const adultAnime1 = {
      mal_id: 99999,
      title: "Explicit Hentai OVA",
      rating: "Rx - Hentai",
      genres: [{ mal_id: 12, name: "Hentai", type: "anime", url: "" }],
    } as unknown as JikanAnimeItem;
    expect(normalizeAnime(adultAnime1)).toBeNull();

    const adultAnime2 = {
      mal_id: 99998,
      title: "Ecchi Erotica Show",
      rating: "R+ - Mild Nudity",
      genres: [{ mal_id: 49, name: "Erotica", type: "anime", url: "" }],
    } as unknown as JikanAnimeItem;
    expect(normalizeAnime(adultAnime2)).toBeNull();

    const adultManga = {
      mal_id: 88888,
      title: "Adult Manga Book",
      genres: [{ mal_id: 12, name: "Hentai", type: "manga", url: "" }],
    } as unknown as JikanMangaItem;
    expect(normalizeManga(adultManga, "manga")).toBeNull();
  });

  it("maps authors roles to people.role and retains source attribution", () => {
    const mockMangaWithRoles = {
      mal_id: 1,
      title: "Monster",
      type: "Manga",
      authors: [
        { mal_id: 1867, name: "Urasawa, Naoki", role: "Story & Art" },
        { mal_id: 2000, name: "Nagasaki, Takashi", role: "" },
      ],
      genres: [],
    } as unknown as JikanMangaItem;

    const normalizedTenrai = normalizeManga(
      mockMangaWithRoles,
      "manga",
      "tenrai"
    );
    expect(normalizedTenrai).not.toBeNull();
    expect(normalizedTenrai?.synopsisSource).toBe("tenrai");
    expect(normalizedTenrai?.people).toHaveLength(2);
    expect(normalizedTenrai?.people[0].name).toBe("Urasawa, Naoki");
    expect(normalizedTenrai?.people[0].role).toBe("Story & Art");
    // Empty role falls back to "author"
    expect(normalizedTenrai?.people[1].name).toBe("Nagasaki, Takashi");
    expect(normalizedTenrai?.people[1].role).toBe("author");
  });

  it("normalizes Novel and Light Novel to type 'novel' with format and null countryOfOrigin", () => {
    const mockNovel = {
      mal_id: 14893,
      title: "Monogatari Series",
      type: "Novel",
      chapters: null,
      volumes: 28,
      status: "Publishing",
      published: { prop: { from: { year: 2006, month: 11, day: 1 } } },
      synopsis: "The Monogatari Series centers on Koyomi Araragi...",
      popularity: 30,
      genres: [{ mal_id: 37, name: "Supernatural", type: "manga", url: "" }],
      authors: [{ mal_id: 5243, name: "NISIOISIN", type: "people", url: "" }],
      images: {
        jpg: { image_url: "", small_image_url: "", large_image_url: "" },
      },
    } as unknown as JikanMangaItem;

    const normNovel = normalizeManga(mockNovel, "novel");
    expect(normNovel).not.toBeNull();
    expect(normNovel?.type).toBe("novel");
    expect(normNovel?.format).toBe("Novel");
    expect(normNovel?.countryOfOrigin).toBeNull();

    const mockLightNovel = {
      mal_id: 5834,
      title: "Sword Art Online",
      type: "Light Novel",
      chapters: null,
      volumes: null,
      status: "Publishing",
      published: { prop: { from: { year: 2009, month: 4, day: 10 } } },
      synopsis: "In the year 2022, Virtual Reality has progressed...",
      popularity: 15,
      genres: [{ mal_id: 1, name: "Action", type: "manga", url: "" }],
      authors: [
        { mal_id: 3679, name: "Kawahara, Reki", type: "people", url: "" },
      ],
      images: {
        jpg: { image_url: "", small_image_url: "", large_image_url: "" },
      },
    } as unknown as JikanMangaItem;

    const normLN = normalizeManga(mockLightNovel, "manga"); // raw type is "Light Novel"
    expect(normLN).not.toBeNull();
    expect(normLN?.type).toBe("novel");
    expect(normLN?.format).toBe("Light Novel");
    expect(normLN?.countryOfOrigin).toBeNull();

    const mockStandardNovel = {
      ...mockLightNovel,
      mal_id: 2002,
      title: "Another",
      type: "Novel",
    } as unknown as JikanMangaItem;

    const normStandardNovel = normalizeManga(mockStandardNovel, "manga"); // raw type is "Novel"
    expect(normStandardNovel).not.toBeNull();
    expect(normStandardNovel?.type).toBe("novel");
    expect(normStandardNovel?.format).toBe("Novel");
    expect(normStandardNovel?.countryOfOrigin).toBeNull();
  });

  it("skips Manhua, One-shot, and Doujinshi with logged reason", () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const mockManhua = {
      mal_id: 42001,
      title: "Tales of Demons and Gods",
      type: "Manhua",
      genres: [],
    } as unknown as JikanMangaItem;

    const mockOneshot = {
      mal_id: 42002,
      title: "Pilot One Shot",
      type: "One-shot",
      genres: [],
    } as unknown as JikanMangaItem;

    const mockDoujinshi = {
      mal_id: 42003,
      title: "Fan Doujinshi",
      type: "Doujinshi",
      genres: [],
    } as unknown as JikanMangaItem;

    expect(normalizeManga(mockManhua)).toBeNull();
    expect(normalizeManga(mockOneshot)).toBeNull();
    expect(normalizeManga(mockDoujinshi)).toBeNull();

    expect(logSpy).toHaveBeenCalledTimes(3);
    expect(logSpy.mock.calls[0][0]).toContain("Manhua");
    expect(logSpy.mock.calls[0][0]).toContain("out of catalog scope");
    expect(logSpy.mock.calls[1][0]).toContain("One-shot");
    expect(logSpy.mock.calls[2][0]).toContain("Doujinshi");

    logSpy.mockRestore();
  });
});

describe("positiveRank", () => {
  it("treats a missing or zero source rank as unranked", () => {
    expect(positiveRank(0)).toBeNull();
    expect(positiveRank(-3)).toBeNull();
    expect(positiveRank(null)).toBeNull();
    expect(positiveRank(undefined)).toBeNull();
    expect(positiveRank(Number.NaN)).toBeNull();
    expect(positiveRank(42)).toBe(42);
  });
});
