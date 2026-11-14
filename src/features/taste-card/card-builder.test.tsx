import React from "react";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TasteCardBuilder } from "./card-builder";
import { TasteCard } from "./taste-card";
import { generateCardText } from "./card-text";
import { getTasteTitle } from "./taste-title";
import type { TasteCardData } from "./queries";

const mockTasteData: TasteCardData = {
  profile: {
    displayName: "Alice",
    username: "alice",
    avatarColor: "text-emerald-500",
    createdAt: "2026-01-01T00:00:00Z",
    memberSinceFormatted: "Jan 2026",
  },
  verdictCounts: { 1: 1, 2: 2, 3: 5, 4: 4 },
  verdictPercentages: { skip: 8, decent: 17, recommended: 42, masterpiece: 33 },
  totalRatings: 12,
  totalReviews: 4,
  genreStats: {
    topGenres: [
      { name: "Sci-Fi", slug: "sci-fi", count: 6, highCount: 5 },
      { name: "Action", slug: "action", count: 5, highCount: 4 },
      { name: "Drama", slug: "drama", count: 4, highCount: 3 },
    ],
    distinctGenreCount: 8,
    topGenreShare: 0.5,
  },
  candidates: [
    { id: "t1", title: "Steins;Gate", type: "anime", source: "favorite" },
    { id: "t2", title: "Monster", type: "manga", source: "masterpiece" },
    {
      id: "t3",
      title: "Cyberpunk: Edgerunners",
      type: "anime",
      source: "recommended",
    },
    { id: "t4", title: "Akira", type: "anime", source: "masterpiece" },
  ],
  bestMatchPercent: 88,
};

describe("Taste Card Builder & Presentation Tests", () => {
  it("renders live preview and customization controls with default switches", () => {
    const html = renderToStaticMarkup(
      <TasteCardBuilder data={mockTasteData} siteUrl="https://kanonlight.com" />
    );

    expect(html).toContain("Format &amp; Size");
    expect(html).toContain("Theme");
    expect(html).toContain("Profile Header");
    expect(html).toContain("Taste Title &amp; Blurb");
    expect(html).toContain("Top Picks");
    expect(html).toContain("Download PNG");
    expect(html).toContain("Copy Text");
    expect(html).toContain("Share");
  });

  it("TasteCard hides and shows sections based on toggle switches", () => {
    // All switches on
    const htmlAll = renderToStaticMarkup(
      <TasteCard
        data={mockTasteData}
        switches={{
          showHeader: true,
          showTasteTitle: true,
          showTopPicks: true,
          showGenres: true,
          showVerdicts: true,
          showStats: true,
          showTasteCircle: true,
          showCredit: true,
        }}
      />
    );

    expect(htmlAll).toContain('data-testid="card-section-taste-title"');
    expect(htmlAll).toContain('data-testid="card-section-top-picks"');
    expect(htmlAll).toContain('data-testid="card-section-genres"');
    expect(htmlAll).toContain('data-testid="card-section-verdicts"');
    expect(htmlAll).toContain('data-testid="card-section-stats"');
    expect(htmlAll).toContain('data-testid="card-section-taste-circle"');
    expect(htmlAll).toContain('data-testid="card-section-credit"');

    // All switches off
    const htmlOff = renderToStaticMarkup(
      <TasteCard
        data={mockTasteData}
        switches={{
          showHeader: false,
          showTasteTitle: false,
          showTopPicks: false,
          showGenres: false,
          showVerdicts: false,
          showStats: false,
          showTasteCircle: false,
          showCredit: false,
        }}
      />
    );

    expect(htmlOff).not.toContain('data-testid="card-section-taste-title"');
    expect(htmlOff).not.toContain('data-testid="card-section-top-picks"');
    expect(htmlOff).not.toContain('data-testid="card-section-genres"');
    expect(htmlOff).not.toContain('data-testid="card-section-verdicts"');
    expect(htmlOff).not.toContain('data-testid="card-section-stats"');
    expect(htmlOff).not.toContain('data-testid="card-section-taste-circle"');
    expect(htmlOff).not.toContain('data-testid="card-section-credit"');
  });

  it("switching size changes card dimensions in TasteCard", () => {
    const htmlSquare = renderToStaticMarkup(
      <TasteCard data={mockTasteData} size="square" />
    );
    expect(htmlSquare).toContain("width:540px;height:540px");

    const htmlPortrait = renderToStaticMarkup(
      <TasteCard data={mockTasteData} size="portrait" />
    );
    expect(htmlPortrait).toContain("width:540px;height:675px");

    const htmlStory = renderToStaticMarkup(
      <TasteCard data={mockTasteData} size="story" />
    );
    expect(htmlStory).toContain("width:360px;height:640px");
  });

  it("generateCardText generates expected clipboard copy payload", () => {
    const tasteTitle = getTasteTitle({
      verdictCounts: mockTasteData.verdictCounts,
      totalRatings: mockTasteData.totalRatings,
      topGenres: mockTasteData.genreStats.topGenres,
      distinctGenreCount: mockTasteData.genreStats.distinctGenreCount,
    });

    const text = generateCardText(
      {
        displayName: mockTasteData.profile.displayName,
        username: mockTasteData.profile.username,
        memberSinceFormatted: mockTasteData.profile.memberSinceFormatted,
        totalRatings: mockTasteData.totalRatings,
        totalReviews: mockTasteData.totalReviews,
        verdictPercentages: mockTasteData.verdictPercentages,
        tasteTitle,
        selectedPicks: mockTasteData.candidates.slice(0, 3).map((c) => c.title),
        topGenres: mockTasteData.genreStats.topGenres.map((g) => g.name),
        bestMatchPercent: mockTasteData.bestMatchPercent,
        siteUrl: "https://kanonlight.com",
      },
      {
        header: true,
        tasteTitle: true,
        topPicks: true,
        genres: true,
        verdicts: true,
        stats: true,
        tasteCircle: true,
      }
    );

    expect(text).toContain("Alice (@alice) on Kanon Light");
    expect(text).toContain("The Masterpiece Collector");
    expect(text).toContain(
      "Top Picks: Steins;Gate, Monster, Cyberpunk: Edgerunners"
    );
    expect(text).toContain(
      "Verdicts: Skip 8% • Decent 17% • Rec 42% • Masterpiece 33%"
    );
    expect(text).toContain("Stats: 12 rated • 4 reviews • Joined Jan 2026");
    expect(text).toContain("Taste Circle: 88% best match");
    expect(text).toContain("kanonlight.com");
  });

  it("omits Taste Circle switch in builder when bestMatchPercent is null", () => {
    const dataWithoutCircle: TasteCardData = {
      ...mockTasteData,
      bestMatchPercent: null,
    };

    const html = renderToStaticMarkup(
      <TasteCardBuilder
        data={dataWithoutCircle}
        siteUrl="https://kanonlight.com"
      />
    );

    // Switch and section must NOT be rendered
    expect(html).not.toContain("Taste Circle Match");
    expect(html).not.toContain('data-testid="card-section-taste-circle"');
  });

  it("includes Taste Circle switch in builder when bestMatchPercent is present", () => {
    const html = renderToStaticMarkup(
      <TasteCardBuilder data={mockTasteData} siteUrl="https://kanonlight.com" />
    );

    expect(html).toContain("Taste Circle Match");
    expect(html).toContain("Displays your highest match %");
  });
});
