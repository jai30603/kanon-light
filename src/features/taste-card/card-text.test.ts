import { describe, it, expect } from "vitest";
import {
  generateCardText,
  type CardTextData,
  type CardSectionToggles,
} from "./card-text";

describe("Taste Card Text Generator (Pure plain text)", () => {
  const mockData: CardTextData = {
    displayName: "Shinji Ikari",
    username: "shinji",
    memberSinceFormatted: "Nov 2026",
    totalRatings: 42,
    totalReviews: 8,
    verdictPercentages: {
      skip: 10,
      decent: 20,
      recommended: 40,
      masterpiece: 30,
    },
    tasteTitle: {
      key: "masterpiece_collector",
      title: "The Masterpiece Collector",
      sentence: "Finds a masterpiece more often than most.",
    },
    selectedPicks: [
      "Neon Genesis Evangelion",
      "Frieren: Beyond Journey's End",
      "Monster",
    ],
    topGenres: ["Psychological", "Drama", "Sci-Fi"],
    bestMatchPercent: 88,
    siteUrl: "https://kanon.app",
  };

  const allOnToggles: CardSectionToggles = {
    header: true,
    tasteTitle: true,
    topPicks: true,
    genres: true,
    verdicts: true,
    stats: true,
    tasteCircle: true,
  };

  it("generates complete text representation with all sections enabled", () => {
    const text = generateCardText(mockData, allOnToggles);

    expect(text).toContain("Shinji Ikari (@shinji) on Kanon Light");
    expect(text).toContain(
      'The Masterpiece Collector — "Finds a masterpiece more often than most."'
    );
    expect(text).toContain(
      "Top Picks: Neon Genesis Evangelion, Frieren: Beyond Journey's End, Monster"
    );
    expect(text).toContain("Top Genres: Psychological, Drama, Sci-Fi");
    expect(text).toContain(
      "Verdicts: Skip 10% • Decent 20% • Rec 40% • Masterpiece 30%"
    );
    expect(text).toContain("Stats: 42 rated • 8 reviews • Joined Nov 2026");
    expect(text).toContain("Taste Circle: 88% best match");
    expect(text).toContain("kanon.app");

    // Plain text verification: zero markdown formatting
    expect(text).not.toContain("**");
    expect(text).not.toContain("##");
    expect(text).not.toContain("```");
  });

  it("omits sections when their toggles are false", () => {
    const minimalToggles: CardSectionToggles = {
      header: true,
      tasteTitle: false,
      topPicks: false,
      genres: false,
      verdicts: true,
      stats: false,
      tasteCircle: false,
    };

    const text = generateCardText(mockData, minimalToggles);

    expect(text).toContain("Shinji Ikari (@shinji) on Kanon Light");
    expect(text).not.toContain("The Masterpiece Collector");
    expect(text).not.toContain("Top Picks:");
    expect(text).not.toContain("Top Genres:");
    expect(text).toContain(
      "Verdicts: Skip 10% • Decent 20% • Rec 40% • Masterpiece 30%"
    );
    expect(text).not.toContain("Stats:");
    expect(text).not.toContain("Taste Circle:");
    expect(text).toContain("kanon.app");
  });

  it("handles empty top picks and null bestMatchPercent cleanly", () => {
    const dataNoPicks: CardTextData = {
      ...mockData,
      selectedPicks: [],
      bestMatchPercent: null,
      siteUrl: null,
    };

    const text = generateCardText(dataNoPicks, allOnToggles);

    expect(text).not.toContain("Top Picks:");
    expect(text).not.toContain("Taste Circle:");
    expect(text).toContain("Kanon Light"); // Fallback branding
  });
});
