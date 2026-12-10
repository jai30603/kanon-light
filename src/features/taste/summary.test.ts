import { describe, it, expect } from "vitest";
import {
  generateSharedTasteSummary,
  buildTasteShareText,
  percentArticle,
  type SharedTitleForSummary,
} from "./summary";

describe("Shared Taste Summary Generator (Pure, deterministic)", () => {
  it("returns null when titles array is empty or missing", () => {
    expect(generateSharedTasteSummary([])).toBeNull();
    expect(generateSharedTasteSummary(null as unknown as [])).toBeNull();
  });

  it("returns null when all titles have missing or empty genres", () => {
    const titles: SharedTitleForSummary[] = [
      { viewerVerdict: 4, targetVerdict: 4, genres: null },
      { viewerVerdict: 4, targetVerdict: 4, genres: [] },
      { viewerVerdict: 1, targetVerdict: 4, genres: [] },
    ];
    expect(generateSharedTasteSummary(titles)).toBeNull();
  });

  it("returns null when no genre has at least 2 titles meeting thresholds", () => {
    // Only 1 title per genre
    const titles: SharedTitleForSummary[] = [
      { viewerVerdict: 4, targetVerdict: 4, genres: ["Action"] },
      { viewerVerdict: 4, targetVerdict: 4, genres: ["Comedy"] },
      { viewerVerdict: 1, targetVerdict: 4, genres: ["Horror"] },
    ];
    expect(generateSharedTasteSummary(titles)).toBeNull();
  });

  describe("'Both love' genres (both verdicts >= 4, top 2 with >= 2 titles)", () => {
    it("generates 'Both love' sentence for 2 qualifying genres", () => {
      const titles: SharedTitleForSummary[] = [
        {
          viewerVerdict: 5,
          targetVerdict: 5,
          genres: ["Psychological", "Thriller"],
        },
        {
          viewerVerdict: 4,
          targetVerdict: 5,
          genres: ["Psychological", "Thriller"],
        },
      ];

      const res = generateSharedTasteSummary(titles);
      expect(res).toBe("You both love psychological and thriller.");
    });

    it("generates 'Both love' sentence for exactly 1 qualifying genre", () => {
      const titles: SharedTitleForSummary[] = [
        {
          viewerVerdict: 5,
          targetVerdict: 4,
          genres: ["Sci-Fi", "Comedy"],
        },
        {
          viewerVerdict: 5,
          targetVerdict: 5,
          genres: ["Sci-Fi", "Drama"],
        },
      ];

      const res = generateSharedTasteSummary(titles);
      expect(res).toBe("You both love sci-fi.");
    });

    it("does not count titles where either verdict is Decent (2) or Skip (1)", () => {
      const titles: SharedTitleForSummary[] = [
        {
          viewerVerdict: 4,
          targetVerdict: 4,
          genres: ["Fantasy"],
        },
        {
          viewerVerdict: 2, // Decent
          targetVerdict: 2, // Decent (diff = 0)
          genres: ["Fantasy"],
        },
      ];

      // Fantasy has only 1 title with both >= 3, and diff is 0
      const res = generateSharedTasteSummary(titles);
      expect(res).toBeNull();
    });

    it("breaks ties deterministically in alphabetical order when counts are equal", () => {
      const titles: SharedTitleForSummary[] = [
        {
          viewerVerdict: 4,
          targetVerdict: 4,
          genres: ["Mystery", "Adventure", "Action"],
        },
        {
          viewerVerdict: 4,
          targetVerdict: 4,
          genres: ["Mystery", "Adventure", "Action"],
        },
      ];

      // Action, Adventure, Mystery all have count 2. Top 2 alphabetical: action and adventure
      const res = generateSharedTasteSummary(titles);
      expect(res).toBe("You both love action and adventure.");
    });
  });

  describe("'Differ most' genre (highest mean disagreement with >= 2 titles)", () => {
    it("generates 'Differ most' sentence when disagreement threshold is met", () => {
      const titles: SharedTitleForSummary[] = [
        {
          viewerVerdict: 4,
          targetVerdict: 1, // diff = 3
          genres: ["Romance"],
        },
        {
          viewerVerdict: 4,
          targetVerdict: 2, // diff = 2
          genres: ["Romance"],
        },
      ];

      const res = generateSharedTasteSummary(titles);
      expect(res).toBe("You differ most on romance.");
    });

    it("picks genre with highest mean disagreement when multiple genres have >= 2 titles", () => {
      const titles: SharedTitleForSummary[] = [
        // Romance: diffs [3, 3] -> mean = 3.0
        { viewerVerdict: 4, targetVerdict: 1, genres: ["Romance"] },
        { viewerVerdict: 4, targetVerdict: 1, genres: ["Romance"] },
        // Sports: diffs [1, 1] -> mean = 1.0
        { viewerVerdict: 3, targetVerdict: 2, genres: ["Sports"] },
        { viewerVerdict: 2, targetVerdict: 1, genres: ["Sports"] },
      ];

      const res = generateSharedTasteSummary(titles);
      expect(res).toBe("You differ most on romance.");
    });

    it("breaks ties on differ most by higher title count, then alphabetical", () => {
      const titles: SharedTitleForSummary[] = [
        // Drama: 3 titles, diffs [2, 2, 2] -> mean = 2.0, count = 3
        { viewerVerdict: 3, targetVerdict: 1, genres: ["Drama"] },
        { viewerVerdict: 4, targetVerdict: 2, genres: ["Drama"] },
        { viewerVerdict: 3, targetVerdict: 1, genres: ["Drama"] },
        // Comedy: 2 titles, diffs [2, 2] -> mean = 2.0, count = 2
        { viewerVerdict: 4, targetVerdict: 2, genres: ["Comedy"] },
        { viewerVerdict: 3, targetVerdict: 1, genres: ["Comedy"] },
      ];

      const res = generateSharedTasteSummary(titles);
      expect(res).toBe("You differ most on drama.");
    });
  });

  describe("Combined sentences and privacy safety", () => {
    it("combines 'Both love' and 'Differ most' into exactly two short sentences", () => {
      const titles: SharedTitleForSummary[] = [
        {
          viewerVerdict: 4,
          targetVerdict: 4,
          genres: ["Psychological", "Thriller"],
        },
        {
          viewerVerdict: 4,
          targetVerdict: 5,
          genres: ["Psychological", "Thriller"],
        },
        {
          viewerVerdict: 5,
          targetVerdict: 1,
          genres: ["Romance"],
        },
        {
          viewerVerdict: 5,
          targetVerdict: 2,
          genres: ["Romance"],
        },
      ];

      const res = generateSharedTasteSummary(titles);
      expect(res).toBe(
        "You both love psychological and thriller. You differ most on romance."
      );
    });

    it("never mentions title names or verdict numbers in the generated summary", () => {
      const fixtureTitles: Array<SharedTitleForSummary & { title: string }> = [
        {
          title: "Death Note Super Secret Title",
          viewerVerdict: 4,
          targetVerdict: 4,
          genres: ["Mystery", "Supernatural"],
        },
        {
          title: "Steins;Gate Hidden Title",
          viewerVerdict: 4,
          targetVerdict: 4,
          genres: ["Mystery", "Supernatural"],
        },
      ];

      const res = generateSharedTasteSummary(fixtureTitles);
      expect(res).toBe("You both love mystery and supernatural.");
      expect(res).not.toContain("Death Note");
      expect(res).not.toContain("Steins;Gate");
      expect(res).not.toContain("4");
      expect(res).not.toContain("Peak");
    });
  });

  describe("Kanongram Share Text Builder", () => {
    it("formats text correctly without summary", () => {
      const text = buildTasteShareText({
        matchPercent: 85,
        targetUsername: "jail",
        sharedCount: 12,
        summary: null,
      });

      expect(text).toBe(
        "I'm an 85% taste match with @jail (12 shared titles)."
      );
    });

    it("appends only the first sentence of the summary when summary is present", () => {
      const text = buildTasteShareText({
        matchPercent: 88,
        targetUsername: "lin",
        sharedCount: 20,
        summary:
          "You both love psychological and thriller. You differ most on romance.",
      });

      expect(text).toBe(
        "I'm an 88% taste match with @lin (20 shared titles). You both love psychological and thriller."
      );
    });

    it("appends full single-sentence summary when only one sentence is present", () => {
      const text = buildTasteShareText({
        matchPercent: 91,
        targetUsername: "jai",
        sharedCount: 15,
        summary: "You both love sci-fi.",
      });

      expect(text).toBe(
        "I'm a 91% taste match with @jai (15 shared titles). You both love sci-fi."
      );
    });

    it("never contains title names or per-title verdicts", () => {
      const fixtureTitles = [
        "Attack on Titan",
        "Fullmetal Alchemist: Brotherhood",
        "Peak",
        "Skip",
      ];

      const text = buildTasteShareText({
        matchPercent: 78,
        targetUsername: "anime_buff",
        sharedCount: 8,
        summary:
          "You both love action and adventure. You differ most on mecha.",
      });

      for (const forbidden of fixtureTitles) {
        expect(text).not.toContain(forbidden);
      }
    });
  });

  describe("Admin Setting Parity & Backwards Compatibility", () => {
    it("accepts legacy config without summaryEnabled or shareEnabled, defaulting both to true", async () => {
      const { appSettingSchemas, DEFAULT_TASTE_CIRCLE_CONFIG } =
        await import("@/lib/validation/settings");

      const legacyConfig = {
        enabled: true,
        minShared: 5,
        minTypeShared: 3,
        minMatchPercent: 70,
        gateRatings: 5,
        goalRatings: 10,
        cacheMinutes: 15,
        baselinePercent: 65,
      };

      const parsed =
        appSettingSchemas.taste_circle_config.safeParse(legacyConfig);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.summaryEnabled).toBe(true);
        expect(parsed.data.shareEnabled).toBe(true);
      }

      expect(DEFAULT_TASTE_CIRCLE_CONFIG.summaryEnabled).toBe(true);
      expect(DEFAULT_TASTE_CIRCLE_CONFIG.shareEnabled).toBe(true);
    });
  });
});

describe("percentArticle", () => {
  it("uses an only before numbers that start with a vowel sound", () => {
    for (const n of [8, 11, 18, 80, 85, 89])
      expect(percentArticle(n)).toBe("an");
    for (const n of [1, 7, 10, 12, 19, 71, 79, 90, 91, 100]) {
      expect(percentArticle(n)).toBe("a");
    }
  });

  it("writes 1 shared title in the singular", () => {
    expect(
      buildTasteShareText({
        matchPercent: 71,
        targetUsername: "jai",
        sharedCount: 1,
      })
    ).toBe("I'm a 71% taste match with @jai (1 shared title).");
  });
});
