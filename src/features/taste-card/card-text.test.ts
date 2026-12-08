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
      not_for_me: 5,
      one_time: 15,
      solid: 40,
      masterpiece: 20,
      goated: 10,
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
    siteUrl: "https://mykanon.moe",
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
      "Verdicts: Goated 10% • Masterpiece 20% • Solid 40% • One Time 15% • Not for Me 5% • Skip 10%"
    );
    expect(text).toContain("Stats: 42 rated • 8 reviews • Joined Nov 2026");
    expect(text).toContain("Taste Circle: 88% best match");
    expect(text).toContain("mykanon.moe");
    expect(text).not.toContain("kanon.app");
    expect(text).not.toContain("kanonlight.com");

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
      "Verdicts: Goated 10% • Masterpiece 20% • Solid 40% • One Time 15% • Not for Me 5% • Skip 10%"
    );
    expect(text).not.toContain("Stats:");
    expect(text).not.toContain("Taste Circle:");
    expect(text).toContain("mykanon.moe");
    expect(text).not.toContain("kanon.app");
    expect(text).not.toContain("kanonlight.com");
  });

  it("handles empty top picks and null bestMatchPercent cleanly, and drops URL line on dev default or null", () => {
    const dataNoPicks: CardTextData = {
      ...mockData,
      selectedPicks: [],
      bestMatchPercent: null,
      siteUrl: null,
    };

    const text = generateCardText(dataNoPicks, allOnToggles);

    expect(text).not.toContain("Top Picks:");
    expect(text).not.toContain("Taste Circle:");
    expect(text).not.toContain("kanon.app");
    expect(text).not.toContain("kanonlight.com");
    // URL line is dropped completely
    expect(text).not.toMatch(/https?:\/\//);
    expect(text.endsWith("Joined Nov 2026")).toBe(true);

    const devData: CardTextData = {
      ...mockData,
      siteUrl: "http://localhost:3000",
    };
    const devText = generateCardText(devData, allOnToggles);
    expect(devText).not.toContain("localhost");
    expect(devText).not.toContain("3000");
    expect(devText.endsWith("88% best match")).toBe(true);
  });

  it("includes badges in generated text when badges toggle is true and badges exist", () => {
    const dataWithBadges: CardTextData = {
      ...mockData,
      badges: ["Founding Member", "Taste Pioneer"],
    };

    const text = generateCardText(dataWithBadges, {
      ...allOnToggles,
      badges: true,
    });

    expect(text).toContain("Badges: Founding Member • Taste Pioneer");
  });

  it("omits badges from generated text when badges toggle is false or badges array is empty", () => {
    const dataWithBadges: CardTextData = {
      ...mockData,
      badges: ["Founding Member"],
    };

    // Toggle false
    const textOff = generateCardText(dataWithBadges, {
      ...allOnToggles,
      badges: false,
    });
    expect(textOff).not.toContain("Badges:");
    expect(textOff).not.toContain("Founding Member");

    // Array empty
    const textEmpty = generateCardText(
      { ...mockData, badges: [] },
      { ...allOnToggles, badges: true }
    );
    expect(textEmpty).not.toContain("Badges:");
  });
});
