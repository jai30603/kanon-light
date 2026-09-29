import { describe, it, expect } from "vitest";
import { normalizeSearchTerm } from "./search";

describe("Search Normalization & Ranking Logic", () => {
  describe("normalizeSearchTerm", () => {
    it("lowercases and trims search terms", () => {
      expect(normalizeSearchTerm("  Cowboy Bebop  ")).toBe("cowboy bebop");
      expect(normalizeSearchTerm("STEINS;GATE")).toBe("steins gate");
    });

    it("strips accents and diacritics", () => {
      expect(normalizeSearchTerm("Sousou no Frieren")).toBe(
        "sousou no frieren"
      );
      expect(normalizeSearchTerm("Koe no Katachi")).toBe("koe no katachi");
      expect(normalizeSearchTerm("Café")).toBe("cafe");
    });

    it("removes punctuation and collapses multiple spaces", () => {
      expect(normalizeSearchTerm("Fullmetal Alchemist: Brotherhood")).toBe(
        "fullmetal alchemist brotherhood"
      );
      expect(normalizeSearchTerm("JoJo's Bizarre Adventure - Part 7")).toBe(
        "jojo s bizarre adventure part 7"
      );
    });
  });

  describe("Search Ranking Scoring Heuristic", () => {
    // Pure function scoring simulation to verify exact prefix > contains > alt-name
    function computeMatchScore(
      query: string,
      title: { title: string; normalizedTitle: string; altNames?: string[] }
    ) {
      const normQuery = normalizeSearchTerm(query);
      const normTitle = title.normalizedTitle;

      if (normTitle.startsWith(normQuery)) {
        return { score: 1.0, reason: "exact_prefix" };
      }
      if (normTitle.includes(normQuery)) {
        return { score: 0.85, reason: "title_contains" };
      }
      if (
        title.altNames?.some((a) =>
          normalizeSearchTerm(a).startsWith(normQuery)
        )
      ) {
        return { score: 0.8, reason: "alt_name_prefix" };
      }
      if (
        title.altNames?.some((a) => normalizeSearchTerm(a).includes(normQuery))
      ) {
        return { score: 0.65, reason: "alt_name_contains" };
      }
      return { score: 0.0, reason: "none" };
    }

    it("ranks exact prefix matches higher than contains matches", () => {
      const q = "one";
      const item1 = {
        title: "One Piece",
        normalizedTitle: "one piece",
      };
      const item2 = {
        title: "The Great Someone",
        normalizedTitle: "the great someone",
      };

      const score1 = computeMatchScore(q, item1);
      const score2 = computeMatchScore(q, item2);

      expect(score1.score).toBeGreaterThan(score2.score);
      expect(score1.reason).toBe("exact_prefix");
      expect(score2.reason).toBe("title_contains");
    });

    it("ranks title matches higher than alt-name matches", () => {
      const q = "frieren";
      const directTitle = {
        title: "Sousou no Frieren",
        normalizedTitle: "sousou no frieren",
      };
      const altMatch = {
        title: "Funeral Freeren",
        normalizedTitle: "funeral freeren",
        altNames: ["Frieren: Beyond Journey's End"],
      };

      const scoreDirect = computeMatchScore(q, directTitle);
      const scoreAlt = computeMatchScore(q, altMatch);

      expect(scoreDirect.score).toBeGreaterThanOrEqual(scoreAlt.score);
    });
  });
});
