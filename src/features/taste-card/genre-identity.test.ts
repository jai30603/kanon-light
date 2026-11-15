import { describe, it, expect } from "vitest";
import {
  getGenreIdentity,
  type GenreIdentityStatsInput,
} from "./genre-identity";

describe("Genre Identity Pure Rule Engine (getGenreIdentity)", () => {
  describe("Eligibility Rules and Reasons", () => {
    it("returns ineligible with clear message when totalRatings < minRatings", () => {
      const input: GenreIdentityStatsInput = {
        totalRatings: 8,
        minRatings: 10,
        allGenres: [
          {
            name: "Drama",
            slug: "drama",
            count: 3,
            highCount: 2,
            verdictSum: 10,
          },
          {
            name: "Action",
            slug: "action",
            count: 3,
            highCount: 2,
            verdictSum: 10,
          },
          {
            name: "Sci-Fi",
            slug: "sci-fi",
            count: 2,
            highCount: 1,
            verdictSum: 6,
          },
        ],
      };

      const result = getGenreIdentity(input);
      expect(result.eligible).toBe(false);
      expect(result.reasonIfNot).toBe(
        "Rate at least 10 titles to unlock Genre Identity."
      );
    });

    it("returns ineligible when user has fewer than 3 genres with >= 2 rated titles", () => {
      const input: GenreIdentityStatsInput = {
        totalRatings: 12,
        minRatings: 10,
        allGenres: [
          {
            name: "Drama",
            slug: "drama",
            count: 8,
            highCount: 6,
            verdictSum: 28,
          },
          {
            name: "Action",
            slug: "action",
            count: 3,
            highCount: 2,
            verdictSum: 9,
          },
          {
            name: "Sci-Fi",
            slug: "sci-fi",
            count: 1,
            highCount: 1,
            verdictSum: 4,
          }, // only 1 title
        ],
      };

      const result = getGenreIdentity(input);
      expect(result.eligible).toBe(false);
      expect(result.reasonIfNot).toBe(
        "Need at least 3 genres with 2 or more rated titles each."
      );
    });

    it("returns eligible when user meets minRatings and has >= 3 genres with >= 2 titles", () => {
      const input: GenreIdentityStatsInput = {
        totalRatings: 10,
        minRatings: 10,
        allGenres: [
          {
            name: "Drama",
            slug: "drama",
            count: 4,
            highCount: 3,
            verdictSum: 14,
          },
          {
            name: "Action",
            slug: "action",
            count: 3,
            highCount: 2,
            verdictSum: 9,
          },
          {
            name: "Comedy",
            slug: "comedy",
            count: 2,
            highCount: 1,
            verdictSum: 6,
          },
          {
            name: "Romance",
            slug: "romance",
            count: 1,
            highCount: 0,
            verdictSum: 2,
          },
        ],
      };

      const result = getGenreIdentity(input);
      expect(result.eligible).toBe(true);
      expect(result.reasonIfNot).toBeNull();
      expect(result.distinctGenres).toBe(4);
    });
  });

  describe("Award-Winning Tag Exclusion", () => {
    it("excludes award-winning tag from distinctGenres, bars, sentence, and highlights", () => {
      const input: GenreIdentityStatsInput = {
        totalRatings: 15,
        allGenres: [
          {
            name: "Award Winning",
            slug: "award-winning",
            count: 10,
            highCount: 10,
            verdictSum: 40,
          },
          {
            name: "Drama",
            slug: "drama",
            count: 5,
            highCount: 4,
            verdictSum: 18,
          },
          {
            name: "Mystery",
            slug: "mystery",
            count: 4,
            highCount: 3,
            verdictSum: 15,
          },
          {
            name: "Action",
            slug: "action",
            count: 3,
            highCount: 2,
            verdictSum: 8,
          },
        ],
      };

      const result = getGenreIdentity(input);
      expect(result.distinctGenres).toBe(3);
      expect(result.topGenres.some((g) => g.slug === "award-winning")).toBe(
        false
      );
      expect(result.sentence).not.toContain("Award Winning");
      expect(result.strongest?.slug).not.toBe("award-winning");
      expect(result.toughest?.slug).not.toBe("award-winning");
    });
  });

  describe("Headline Sentence Formatting (1, 2, 3+ genres)", () => {
    it("formats sentence for 0 genres", () => {
      const result = getGenreIdentity({ totalRatings: 0, allGenres: [] });
      expect(result.sentence).toBe(
        "Explore titles to discover your genre identity."
      );
    });

    it("formats sentence for 1 genre", () => {
      const result = getGenreIdentity({
        totalRatings: 3,
        allGenres: [
          {
            name: "Cyberpunk",
            slug: "cyberpunk",
            count: 3,
            highCount: 3,
            verdictSum: 12,
          },
        ],
      });
      expect(result.sentence).toBe("Mostly Cyberpunk.");
    });

    it("formats sentence for 2 genres", () => {
      const result = getGenreIdentity({
        totalRatings: 6,
        allGenres: [
          {
            name: "Drama",
            slug: "drama",
            count: 4,
            highCount: 4,
            verdictSum: 16,
          },
          {
            name: "Mystery",
            slug: "mystery",
            count: 2,
            highCount: 2,
            verdictSum: 8,
          },
        ],
      });
      expect(result.sentence).toBe("Mostly Drama and Mystery.");
    });

    it("formats sentence for 3 or more genres (with Oxford comma and 'and')", () => {
      const result = getGenreIdentity({
        totalRatings: 12,
        allGenres: [
          {
            name: "Psychological",
            slug: "psychological",
            count: 5,
            highCount: 5,
            verdictSum: 20,
          },
          {
            name: "Drama",
            slug: "drama",
            count: 4,
            highCount: 4,
            verdictSum: 15,
          },
          {
            name: "Sci-Fi",
            slug: "sci-fi",
            count: 2,
            highCount: 2,
            verdictSum: 7,
          },
          {
            name: "Action",
            slug: "action",
            count: 1,
            highCount: 1,
            verdictSum: 3,
          },
        ],
      });
      expect(result.sentence).toBe("Mostly Psychological, Drama and Sci-Fi.");
    });
  });

  describe("Ordering and Tie-Breaks", () => {
    it("ranks topGenres bars by count DESC, tie-breaking by highCount DESC then name A-Z", () => {
      const input: GenreIdentityStatsInput = {
        totalRatings: 20,
        allGenres: [
          // A and B tie on count (5), but A has higher highCount (4 vs 3)
          {
            name: "Comedy",
            slug: "comedy",
            count: 5,
            highCount: 3,
            verdictSum: 14,
          },
          {
            name: "Action",
            slug: "action",
            count: 5,
            highCount: 4,
            verdictSum: 16,
          },
          // C and D tie on count (4) and highCount (2) -> name A-Z tie-break
          {
            name: "Romance",
            slug: "romance",
            count: 4,
            highCount: 2,
            verdictSum: 10,
          },
          {
            name: "Adventure",
            slug: "adventure",
            count: 4,
            highCount: 2,
            verdictSum: 11,
          },
          {
            name: "Sci-Fi",
            slug: "sci-fi",
            count: 2,
            highCount: 1,
            verdictSum: 5,
          },
          {
            name: "Horror",
            slug: "horror",
            count: 1,
            highCount: 0,
            verdictSum: 2,
          },
        ],
      };

      const result = getGenreIdentity(input);
      // Top 5 horizontal bars:
      expect(result.topGenres.length).toBe(5);
      expect(result.topGenres[0].name).toBe("Action"); // count 5, high 4
      expect(result.topGenres[1].name).toBe("Comedy"); // count 5, high 3
      expect(result.topGenres[2].name).toBe("Adventure"); // count 4, high 2, name "Adv" < "Rom"
      expect(result.topGenres[3].name).toBe("Romance"); // count 4, high 2
      expect(result.topGenres[4].name).toBe("Sci-Fi"); // count 2

      // Share calculation:
      expect(result.topGenres[0].share).toBe(5 / 20); // 0.25
      expect(result.topGenres[0].sharePercent).toBe(25);
    });

    it("ranks sentence genres by highCount DESC, tie-breaking by count DESC then name A-Z", () => {
      const input: GenreIdentityStatsInput = {
        totalRatings: 20,
        allGenres: [
          // X and Y tie on highCount (3), but Y has higher total count (6 vs 4)
          {
            name: "Mystery",
            slug: "mystery",
            count: 4,
            highCount: 3,
            verdictSum: 13,
          },
          {
            name: "Thriller",
            slug: "thriller",
            count: 6,
            highCount: 3,
            verdictSum: 18,
          },
          // Z has higher highCount (4)
          {
            name: "Drama",
            slug: "drama",
            count: 5,
            highCount: 4,
            verdictSum: 17,
          },
          // W ties on highCount (2) and count (2) with V -> alphabetical tie-break
          {
            name: "Sci-Fi",
            slug: "sci-fi",
            count: 2,
            highCount: 2,
            verdictSum: 7,
          },
          {
            name: "Comedy",
            slug: "comedy",
            count: 2,
            highCount: 2,
            verdictSum: 7,
          },
        ],
      };

      const result = getGenreIdentity(input);
      // 1. Drama (high 4)
      // 2. Thriller (high 3, count 6)
      // 3. Mystery (high 3, count 4)
      expect(result.sentence).toBe("Mostly Drama, Thriller and Mystery.");
    });
  });

  describe("Strongest & Toughest Highlights", () => {
    it("returns null for both when fewer than 2 genres have >= 3 rated titles", () => {
      const input: GenreIdentityStatsInput = {
        totalRatings: 10,
        allGenres: [
          {
            name: "Drama",
            slug: "drama",
            count: 5,
            highCount: 4,
            verdictSum: 18,
          },
          {
            name: "Action",
            slug: "action",
            count: 2,
            highCount: 1,
            verdictSum: 6,
          }, // < 3 ratings
          {
            name: "Comedy",
            slug: "comedy",
            count: 2,
            highCount: 1,
            verdictSum: 5,
          }, // < 3 ratings
        ],
      };

      const result = getGenreIdentity(input);
      expect(result.strongest).toBeNull();
      expect(result.toughest).toBeNull();
    });

    it("returns null for both when 2 genres have identical average verdict and pick the same genre", () => {
      const input: GenreIdentityStatsInput = {
        totalRatings: 10,
        allGenres: [
          // Both have exact same avg (3.0), strongest and toughest would pick the same tie-break
          {
            name: "Drama",
            slug: "drama",
            count: 3,
            highCount: 2,
            verdictSum: 9,
          }, // avg 3.0
          {
            name: "Action",
            slug: "action",
            count: 3,
            highCount: 2,
            verdictSum: 9,
          }, // avg 3.0
        ],
      };

      const result = getGenreIdentity(input);
      // Because sortedStrongest[0] and sortedToughest[0] both evaluate to Action (by tie-break),
      // candidateStrongest.slug === candidateToughest.slug -> both are null
      expect(result.strongest).toBeNull();
      expect(result.toughest).toBeNull();
    });

    it("correctly identifies strongest and toughest with >= 3 ratings, using tie-break rules", () => {
      const input: GenreIdentityStatsInput = {
        totalRatings: 15,
        allGenres: [
          // Drama: 4 titles, sum 15 -> avg = 3.75 -> 3.8
          {
            name: "Drama",
            slug: "drama",
            count: 4,
            highCount: 4,
            verdictSum: 15,
          },
          // Sci-Fi: 3 titles, sum 11 -> avg = 3.67 -> 3.7
          {
            name: "Sci-Fi",
            slug: "sci-fi",
            count: 3,
            highCount: 2,
            verdictSum: 11,
          },
          // Action: 3 titles, sum 5 -> avg = 1.67 -> 1.7
          {
            name: "Action",
            slug: "action",
            count: 3,
            highCount: 0,
            verdictSum: 5,
          },
          // Romance: 2 titles, sum 8 -> avg = 4.0 (EXCLUDED because count < 3!)
          {
            name: "Romance",
            slug: "romance",
            count: 2,
            highCount: 2,
            verdictSum: 8,
          },
        ],
      };

      const result = getGenreIdentity(input);
      expect(result.strongest).toEqual({
        name: "Drama",
        slug: "drama",
        count: 4,
        verdictAvg: 3.8,
      });
      expect(result.toughest).toEqual({
        name: "Action",
        slug: "action",
        count: 3,
        verdictAvg: 1.7,
      });
    });
  });

  describe("Pure-Function Boundary Tests", () => {
    it("handles null, undefined, empty arrays, and malformed inputs gracefully without throwing", () => {
      const res1 = getGenreIdentity({ totalRatings: 0 });
      expect(res1.eligible).toBe(false);
      expect(res1.topGenres).toEqual([]);
      expect(res1.strongest).toBeNull();
      expect(res1.toughest).toBeNull();

      const res2 = getGenreIdentity({
        totalRatings: 10,
        allGenres: [
          null as unknown as import("./genre-identity").GenreIdentityInputStat,
          {
            name: "",
            slug: "",
            count: 0,
            highCount: 0,
            verdictSum: 0,
          },
        ],
      });
      expect(res2.distinctGenres).toBe(0);
      expect(res2.eligible).toBe(false);
    });
  });
});
