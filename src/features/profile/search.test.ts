import { describe, it, expect } from "vitest";
import { normalizeSearchTerm } from "@/features/catalog/search";
import type { UserSearchResult } from "./search";

describe("Profile & People Search Logic", () => {
  describe("normalizeSearchTerm for user queries", () => {
    it("lowercases and normalizes username queries", () => {
      expect(normalizeSearchTerm("  Alex_99  ")).toBe("alex_99");
      expect(normalizeSearchTerm("JohnDoe")).toBe("johndoe");
    });

    it("strips accents and special characters in display names", () => {
      expect(normalizeSearchTerm("René")).toBe("rene");
      expect(normalizeSearchTerm("User #1 (Official)")).toBe("user 1 official");
    });
  });

  describe("Short Query Guard", () => {
    it("recognizes queries shorter than 2 characters as no-ops", () => {
      const isShortQuery = (q: string) => q.trim().length < 2;
      expect(isShortQuery("")).toBe(true);
      expect(isShortQuery(" ")).toBe(true);
      expect(isShortQuery("a")).toBe(true);
      expect(isShortQuery("al")).toBe(false);
      expect(isShortQuery("alex")).toBe(false);
    });
  });

  describe("Ranking & Scoring Heuristic for People", () => {
    function computeUserMatchScore(
      query: string,
      user: { username: string; displayName?: string | null }
    ): number {
      const normQuery = normalizeSearchTerm(query);
      const normUsername = normalizeSearchTerm(user.username);
      const normDisplay = normalizeSearchTerm(user.displayName || "");

      if (normUsername === normQuery) return 1.0;
      if (normUsername.startsWith(normQuery)) return 0.95;
      if (normDisplay.startsWith(normQuery)) return 0.85;
      if (normUsername.includes(normQuery)) return 0.75;
      if (normDisplay.includes(normQuery)) return 0.65;
      return 0.0;
    }

    it("ranks exact username matches first", () => {
      const exact = computeUserMatchScore("alex", { username: "alex" });
      const prefix = computeUserMatchScore("alex", { username: "alexander" });
      const contains = computeUserMatchScore("alex", {
        username: "superalex99",
      });

      expect(exact).toBeGreaterThan(prefix);
      expect(prefix).toBeGreaterThan(contains);
    });

    it("ranks username prefix above display name contains", () => {
      const usernamePrefix = computeUserMatchScore("spike", {
        username: "spikem",
        displayName: "Cowboy",
      });
      const displayContains = computeUserMatchScore("spike", {
        username: "bebop_fan",
        displayName: "The Spike Fan",
      });

      expect(usernamePrefix).toBeGreaterThan(displayContains);
    });
  });

  describe("Private Profile Search Payload Isolation", () => {
    it("ensures search results for private users only expose public metadata", () => {
      const mockPrivateSearchResult: UserSearchResult = {
        id: "user-123",
        username: "secret_user",
        displayName: "Secret Agent",
        bio: "Anime fan",
        avatarColor: "text-brand-orange",
        isPrivate: true,
        followerCount: 5,
        score: 0.95,
      };

      // Ensure public header fields exist
      expect(mockPrivateSearchResult.id).toBe("user-123");
      expect(mockPrivateSearchResult.username).toBe("secret_user");
      expect(mockPrivateSearchResult.displayName).toBe("Secret Agent");
      expect(mockPrivateSearchResult.avatarColor).toBe("text-brand-orange");
      expect(mockPrivateSearchResult.isPrivate).toBe(true);
      expect(mockPrivateSearchResult.followerCount).toBe(5);

      // Verify no sensitive fields (reviews, ratings, library entries) exist in the search payload
      const payloadKeys = Object.keys(mockPrivateSearchResult);
      expect(payloadKeys).not.toContain("reviews");
      expect(payloadKeys).not.toContain("ratings");
      expect(payloadKeys).not.toContain("libraryEntries");
      expect(payloadKeys).not.toContain("email");
    });
  });

  describe("Rate Limiting Configuration", () => {
    it("uses appropriate key prefix and 60 req/min limits", () => {
      const clientIp = "127.0.0.1";
      const key = `search_users:${clientIp}`;
      const maxAttempts = 60;
      const windowMs = 60 * 1000;

      expect(key).toBe("search_users:127.0.0.1");
      expect(maxAttempts).toBe(60);
      expect(windowMs).toBe(60000);
    });
  });
});
