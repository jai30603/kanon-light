import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GenreIdentityCard } from "./genre-identity-card";
import { TasteCard } from "./taste-card";
import { TasteCardBuilder } from "./card-builder";
import {
  generateGenreIdentityText,
  type GenreIdentityTextData,
} from "./genre-identity-text";
import type { TasteCardData } from "./queries";

describe("Genre Identity Card & UI Integration", () => {
  const eligibleData: TasteCardData = {
    profile: {
      displayName: "Rei Ayanami",
      username: "rei",
      avatarColor: "text-blue-400",
      createdAt: "2026-01-01T00:00:00.000Z",
      memberSinceFormatted: "Jan 2026",
    },
    verdictCounts: { 1: 1, 2: 0, 3: 2, 4: 5, 5: 5, 6: 2 },
    verdictPercentages: {
      skip: 7,
      not_for_me: 0,
      one_time: 13,
      solid: 33,
      masterpiece: 33,
      goated: 13,
    },
    totalRatings: 15,
    totalReviews: 3,
    genreStats: {
      topGenres: [
        {
          name: "Psychological",
          slug: "psychological",
          count: 6,
          highCount: 5,
          verdictSum: 22,
        },
        {
          name: "Drama",
          slug: "drama",
          count: 5,
          highCount: 4,
          verdictSum: 18,
        },
        {
          name: "Sci-Fi",
          slug: "sci-fi",
          count: 4,
          highCount: 3,
          verdictSum: 14,
        },
      ],
      distinctGenreCount: 4,
      topGenreShare: 6 / 15,
      allGenres: [
        {
          name: "Psychological",
          slug: "psychological",
          count: 6,
          highCount: 5,
          verdictSum: 22,
        },
        {
          name: "Drama",
          slug: "drama",
          count: 5,
          highCount: 4,
          verdictSum: 18,
        },
        {
          name: "Sci-Fi",
          slug: "sci-fi",
          count: 4,
          highCount: 3,
          verdictSum: 14,
        },
        {
          name: "Action",
          slug: "action",
          count: 3,
          highCount: 1,
          verdictSum: 6,
        },
      ],
    },
    candidates: [
      {
        id: "c1",
        slug: "eva",
        title: "Evangelion",
        type: "anime",
        source: "masterpiece",
        verdict: 4,
      },
    ],
    bestMatchPercent: 85,
  };

  const ineligibleData: TasteCardData = {
    ...eligibleData,
    totalRatings: 8,
    genreStats: {
      topGenres: [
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
          verdictSum: 5,
        },
        {
          name: "Comedy",
          slug: "comedy",
          count: 1,
          highCount: 0,
          verdictSum: 2,
        },
      ],
      distinctGenreCount: 3,
      topGenreShare: 5 / 8,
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
          verdictSum: 5,
        },
        {
          name: "Comedy",
          slug: "comedy",
          count: 1,
          highCount: 0,
          verdictSum: 2,
        },
      ],
    },
  };

  describe("Builder Card-Type Switch", () => {
    it("defaults to 'taste' card kind and renders TasteCard", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder data={eligibleData} siteUrl="https://kanon.example" />
      );

      // Taste Card elements are present
      expect(html).toContain('data-testid="taste-card-root"');
      // Genre Identity elements are not initially active in markup
      expect(html).not.toContain('data-testid="genre-identity-card-root"');
      // Shows Card Type switch options
      expect(html).toContain("Taste Card");
      expect(html).toContain("Genre Identity");
    });

    it("displays disabled reason when user is ineligible for Genre Identity", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={ineligibleData}
          siteUrl="https://kanon.example"
        />
      );

      expect(html).toContain('data-testid="genre-identity-disabled-reason"');
      expect(html).toContain(
        "Rate at least 10 titles to unlock Genre Identity."
      );
    });
  });

  describe("GenreIdentityCard Section Switches and Tokens", () => {
    it("never contains 'var(--' in the rendered card markup (strict theme-safe hex contract)", () => {
      const htmlMidnight = renderToStaticMarkup(
        <GenreIdentityCard data={eligibleData} theme="midnight" size="square" />
      );
      expect(htmlMidnight).not.toContain("var(--");

      const htmlGraphite = renderToStaticMarkup(
        <GenreIdentityCard
          data={eligibleData}
          theme="graphite"
          size="portrait"
        />
      );
      expect(htmlGraphite).not.toContain("var(--");

      const htmlOutline = renderToStaticMarkup(
        <GenreIdentityCard data={eligibleData} theme="outline" size="story" />
      );
      expect(htmlOutline).not.toContain("var(--");
    });

    it("respects section switches to toggle card sections on and off", () => {
      const allOffHtml = renderToStaticMarkup(
        <GenreIdentityCard
          data={eligibleData}
          switches={{
            showHeader: false,
            showHeadline: false,
            showTopGenres: false,
            showHighlights: false,
            showStats: false,
            showCredit: false,
          }}
        />
      );

      expect(allOffHtml).not.toContain("Rei Ayanami");
      expect(allOffHtml).not.toContain('data-testid="genre-identity-headline"');
      expect(allOffHtml).not.toContain(
        'data-testid="genre-identity-top-genres"'
      );
      expect(allOffHtml).not.toContain(
        'data-testid="genre-identity-highlights"'
      );
      expect(allOffHtml).not.toContain('data-testid="genre-identity-stats"');
      expect(allOffHtml).not.toContain("@rei");

      const allOnHtml = renderToStaticMarkup(
        <GenreIdentityCard
          data={eligibleData}
          switches={{
            showHeader: true,
            showHeadline: true,
            showTopGenres: true,
            showHighlights: true,
            showStats: true,
            showCredit: true,
          }}
        />
      );

      expect(allOnHtml).toContain("Rei Ayanami");
      expect(allOnHtml).toContain('data-testid="genre-identity-headline"');
      expect(allOnHtml).toContain('data-testid="genre-identity-top-genres"');
      expect(allOnHtml).toContain('data-testid="genre-identity-highlights"');
      expect(allOnHtml).toContain('data-testid="genre-identity-stats"');
      expect(allOnHtml).toContain("@rei");
    });
  });

  describe("Genre Identity Text Export", () => {
    const textData: GenreIdentityTextData = {
      displayName: "Rei Ayanami",
      username: "rei",
      memberSinceFormatted: "Jan 2026",
      totalRatings: 15,
      genreIdentity: {
        sentence: "Mostly Psychological, Drama and Sci-Fi.",
        topGenres: [
          {
            name: "Psychological",
            slug: "psychological",
            count: 6,
            highCount: 5,
            verdictSum: 22,
            share: 6 / 15,
            sharePercent: 40,
            verdictAvg: 3.7,
          },
          {
            name: "Drama",
            slug: "drama",
            count: 5,
            highCount: 4,
            verdictSum: 18,
            share: 5 / 15,
            sharePercent: 33,
            verdictAvg: 3.6,
          },
          {
            name: "Sci-Fi",
            slug: "sci-fi",
            count: 4,
            highCount: 3,
            verdictSum: 14,
            share: 4 / 15,
            sharePercent: 27,
            verdictAvg: 3.5,
          },
        ],
        strongest: {
          name: "Psychological",
          slug: "psychological",
          count: 6,
          verdictAvg: 3.7,
        },
        toughest: {
          name: "Sci-Fi",
          slug: "sci-fi",
          count: 4,
          verdictAvg: 3.5,
        },
        distinctGenres: 3,
        eligible: true,
        reasonIfNot: null,
      },
      siteUrl: "https://mykanon.moe",
    };

    it("generates complete text output with all sections enabled", () => {
      const text = generateGenreIdentityText(textData, {
        header: true,
        headline: true,
        topGenres: true,
        highlights: true,
        stats: true,
      });

      expect(text).toContain("Rei Ayanami (@rei) on Kanon Light");
      expect(text).toContain(
        'My Genre Identity — "Mostly Psychological, Drama and Sci-Fi."'
      );
      expect(text).toContain(
        "Top Genres: Psychological (6 titles, 40%), Drama (5 titles, 33%), Sci-Fi (4 titles, 27%)"
      );
      expect(text).toContain(
        "Strongest: Psychological (3.7/4 avg) • Toughest on: Sci-Fi (3.5/4 avg)"
      );
      expect(text).toContain(
        "Stats: 15 rated • 3 distinct genres • Joined Jan 2026"
      );
      expect(text).toContain("mykanon.moe");
      expect(text).not.toContain("kanon.app");
      expect(text).not.toContain("kanonlight.com");
    });

    it("omits toggled-off sections and drops host when siteUrl is missing or localhost", () => {
      const text = generateGenreIdentityText(
        { ...textData, siteUrl: "http://localhost:3000" },
        {
          header: true,
          headline: false,
          topGenres: true,
          highlights: false,
          stats: false,
        }
      );

      expect(text).toContain("Rei Ayanami (@rei) on Kanon Light");
      expect(text).not.toContain("My Genre Identity");
      expect(text).toContain("Top Genres:");
      expect(text).not.toContain("Strongest:");
      expect(text).not.toContain("Stats:");
      expect(text).not.toContain("localhost");
      expect(text).not.toContain("http");
    });
  });

  describe("Existing Taste Card Rendering Parity", () => {
    it("ensures TasteCard renders byte-identical HTML for the same input props", () => {
      const html1 = renderToStaticMarkup(
        <TasteCard data={eligibleData} theme="midnight" size="square" />
      );
      const html2 = renderToStaticMarkup(
        <TasteCard data={eligibleData} theme="midnight" size="square" />
      );

      expect(html1).toBe(html2);
      expect(html1).toContain("KANON");
      expect(html1).toContain("Rei Ayanami");
      expect(html1).not.toContain("var(--");
    });
  });
});
