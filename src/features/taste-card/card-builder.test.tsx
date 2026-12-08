import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  TasteCardBuilder,
  executeCardShare,
  buildPublicCardUrl,
} from "./card-builder";
import { TasteCard, isTasteCardSquareCrowded } from "./taste-card";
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
  verdictCounts: { 1: 1, 2: 0, 3: 2, 4: 5, 5: 3, 6: 1 },
  verdictPercentages: {
    skip: 8,
    not_for_me: 0,
    one_time: 17,
    solid: 42,
    masterpiece: 25,
    goated: 8,
  },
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
    {
      id: "t1",
      title: "Steins;Gate",
      type: "anime",
      source: "favorite",
      slug: "steins-gate",
      verdict: 2,
    },
    {
      id: "t2",
      title: "Monster",
      type: "manga",
      source: "masterpiece",
      slug: "monster",
      verdict: 5,
    },
    {
      id: "t3",
      title: "Cyberpunk: Edgerunners",
      type: "anime",
      source: "solid",
      slug: "cyberpunk",
      verdict: 4,
    },
    {
      id: "t4",
      title: "Akira",
      type: "anime",
      source: "goated",
      slug: "akira",
      verdict: 6,
    },
  ],
  bestMatchPercent: 88,
};

describe("Taste Card Builder & Presentation Tests", () => {
  it("renders live preview and customization controls with default switches", () => {
    const html = renderToStaticMarkup(
      <TasteCardBuilder data={mockTasteData} siteUrl="https://example.com" />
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
        siteUrl: "https://example.com",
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
      "Verdicts: Goated 8% • Masterpiece 25% • Solid 42% • One Time 17% • Not for Me 0% • Skip 8%"
    );
    expect(text).toContain("Stats: 12 rated • 4 reviews • Joined Jan 2026");
    expect(text).toContain("Taste Circle: 88% best match");
    expect(text).toContain("example.com");
  });

  it("omits Taste Circle switch in builder when bestMatchPercent is null", () => {
    const dataWithoutCircle: TasteCardData = {
      ...mockTasteData,
      bestMatchPercent: null,
    };

    const html = renderToStaticMarkup(
      <TasteCardBuilder
        data={dataWithoutCircle}
        siteUrl="https://example.com"
      />
    );

    // Switch and section must NOT be rendered
    expect(html).not.toContain("Taste Circle Match");
    expect(html).not.toContain('data-testid="card-section-taste-circle"');
  });

  it("includes Taste Circle switch in builder when bestMatchPercent is present", () => {
    const html = renderToStaticMarkup(
      <TasteCardBuilder data={mockTasteData} siteUrl="https://example.com" />
    );

    expect(html).toContain("Taste Circle Match");
    expect(html).toContain("Displays your highest match %");
  });

  describe("Theme-Independent Verdict Colours (No CSS variables)", () => {
    it("rendered card contains no 'var(--verdict' across all themes", () => {
      const themes = ["midnight", "graphite", "outline"] as const;
      for (const th of themes) {
        const html = renderToStaticMarkup(
          <TasteCard
            data={mockTasteData}
            theme={th}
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
        expect(html).not.toContain("var(--verdict");
      }
    });
  });

  describe("Domain & Footer Hygiene (No invented domains)", () => {
    it("card output and text export never contain 'kanon.app' or 'kanonlight.com'", () => {
      const cardHtml = renderToStaticMarkup(
        <TasteCard
          data={mockTasteData}
          siteUrl="https://custom.media.net"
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
      expect(cardHtml).not.toContain("kanon.app");
      expect(cardHtml).not.toContain("kanonlight.com");

      const text = generateCardText(
        {
          displayName: mockTasteData.profile.displayName,
          username: mockTasteData.profile.username,
          memberSinceFormatted: mockTasteData.profile.memberSinceFormatted,
          totalRatings: mockTasteData.totalRatings,
          totalReviews: mockTasteData.totalReviews,
          verdictPercentages: mockTasteData.verdictPercentages,
          tasteTitle: getTasteTitle({
            verdictCounts: mockTasteData.verdictCounts,
            totalRatings: mockTasteData.totalRatings,
            topGenres: mockTasteData.genreStats.topGenres,
            distinctGenreCount: mockTasteData.genreStats.distinctGenreCount,
          }),
          selectedPicks: ["Steins;Gate"],
          topGenres: ["Sci-Fi"],
          bestMatchPercent: mockTasteData.bestMatchPercent,
          siteUrl: "https://custom.media.net",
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
      expect(text).not.toContain("kanon.app");
      expect(text).not.toContain("kanonlight.com");
    });

    it("host appears in card and text when siteUrl is a production URL", () => {
      const prodUrl = "https://media.anime-hub.org/card";
      const cardHtml = renderToStaticMarkup(
        <TasteCard data={mockTasteData} siteUrl={prodUrl} />
      );
      expect(cardHtml).toContain("media.anime-hub.org");
      expect(cardHtml).toContain("KANON LIGHT");
      expect(cardHtml).toContain(`@${mockTasteData.profile.username}`);

      const text = generateCardText(
        {
          displayName: mockTasteData.profile.displayName,
          username: mockTasteData.profile.username,
          memberSinceFormatted: mockTasteData.profile.memberSinceFormatted,
          totalRatings: mockTasteData.totalRatings,
          totalReviews: mockTasteData.totalReviews,
          verdictPercentages: mockTasteData.verdictPercentages,
          tasteTitle: getTasteTitle({
            verdictCounts: mockTasteData.verdictCounts,
            totalRatings: mockTasteData.totalRatings,
            topGenres: mockTasteData.genreStats.topGenres,
            distinctGenreCount: mockTasteData.genreStats.distinctGenreCount,
          }),
          selectedPicks: ["Steins;Gate"],
          topGenres: ["Sci-Fi"],
          bestMatchPercent: mockTasteData.bestMatchPercent,
          siteUrl: prodUrl,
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
      expect(text).toContain("media.anime-hub.org");
    });

    it("nothing appears for the host when siteUrl is a dev default or missing", () => {
      const devCardHtml = renderToStaticMarkup(
        <TasteCard data={mockTasteData} siteUrl="http://localhost:3000" />
      );
      expect(devCardHtml).not.toContain("localhost");
      expect(devCardHtml).toContain("KANON LIGHT");
      expect(devCardHtml).toContain(`@${mockTasteData.profile.username}`);

      const nullCardHtml = renderToStaticMarkup(
        <TasteCard data={mockTasteData} siteUrl={null} />
      );
      expect(nullCardHtml).toContain("KANON LIGHT");
      expect(nullCardHtml).toContain(`@${mockTasteData.profile.username}`);

      const devText = generateCardText(
        {
          displayName: mockTasteData.profile.displayName,
          username: mockTasteData.profile.username,
          memberSinceFormatted: mockTasteData.profile.memberSinceFormatted,
          totalRatings: mockTasteData.totalRatings,
          totalReviews: mockTasteData.totalReviews,
          verdictPercentages: mockTasteData.verdictPercentages,
          tasteTitle: getTasteTitle({
            verdictCounts: mockTasteData.verdictCounts,
            totalRatings: mockTasteData.totalRatings,
            topGenres: mockTasteData.genreStats.topGenres,
            distinctGenreCount: mockTasteData.genreStats.distinctGenreCount,
          }),
          selectedPicks: ["Steins;Gate"],
          topGenres: ["Sci-Fi"],
          bestMatchPercent: mockTasteData.bestMatchPercent,
          siteUrl: "http://localhost:3000",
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
      expect(devText).not.toContain("localhost");
      expect(devText).not.toContain("3000");
    });
  });

  describe("Share Execution Paths", () => {
    const originalNavigator = globalThis.navigator;

    afterEach(() => {
      Object.defineProperty(globalThis, "navigator", {
        value: originalNavigator,
        configurable: true,
        writable: true,
      });
    });

    it("falls back to clipboard with a success toast when navigator.share is unavailable", async () => {
      const mockWriteText = vi.fn().mockResolvedValue(undefined);
      const mockToast = vi.fn();

      Object.defineProperty(globalThis, "navigator", {
        value: {
          clipboard: { writeText: mockWriteText },
          share: undefined,
        },
        configurable: true,
        writable: true,
      });

      await executeCardShare({
        text: "Sample card text",
        toast: mockToast,
      });

      expect(mockWriteText).toHaveBeenCalledWith("Sample card text");
      expect(mockToast).toHaveBeenCalledWith({
        title: "Text Copied",
        description: "Sharing not supported; card text copied to clipboard.",
        type: "success",
      });
    });

    it("silently ignores AbortError when the user dismisses the share sheet", async () => {
      const abortError = new Error("AbortError");
      abortError.name = "AbortError";
      const mockShare = vi.fn().mockRejectedValue(abortError);
      const mockToast = vi.fn();

      Object.defineProperty(globalThis, "navigator", {
        value: {
          share: mockShare,
        },
        configurable: true,
        writable: true,
      });

      await executeCardShare({
        text: "Sample card text",
        toast: mockToast,
      });

      expect(mockShare).toHaveBeenCalled();
      expect(mockToast).not.toHaveBeenCalled();
    });

    it("shows a danger toast when navigator.share throws any other error", async () => {
      const mockShare = vi.fn().mockRejectedValue(new Error("NetworkError"));
      const mockToast = vi.fn();

      Object.defineProperty(globalThis, "navigator", {
        value: {
          share: mockShare,
        },
        configurable: true,
        writable: true,
      });

      await executeCardShare({
        text: "Sample card text",
        toast: mockToast,
      });

      expect(mockShare).toHaveBeenCalled();
      expect(mockToast).toHaveBeenCalledWith({
        title: "Share Failed",
        description: "Could not share card.",
        type: "danger",
      });
    });
  });

  describe("Taste Card Public Link Integration", () => {
    it("renders 'Copy Public Link' button when publicPageEnabled, isAccountPublic, and !searchIndexingOptOut", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={mockTasteData}
          siteUrl="https://kanon.example.com"
          publicPageEnabled={true}
          isAccountPublic={true}
          searchIndexingOptOut={false}
        />
      );

      expect(html).toContain("Copy Public Link");
      expect(html).not.toContain("Public card pages are currently disabled.");
    });

    it("hides 'Copy Public Link' and shows disabled notice when publicPageEnabled is false", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={mockTasteData}
          siteUrl="https://kanon.example.com"
          publicPageEnabled={false}
          isAccountPublic={true}
          searchIndexingOptOut={false}
        />
      );

      expect(html).not.toContain("Copy Public Link");
      expect(html).toContain("Public card pages are currently disabled.");
    });

    it("hides 'Copy Public Link' and shows private account notice when isAccountPublic is false", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={mockTasteData}
          siteUrl="https://kanon.example.com"
          publicPageEnabled={true}
          isAccountPublic={false}
          searchIndexingOptOut={false}
        />
      );

      expect(html).not.toContain("Copy Public Link");
      expect(html).toContain("Private accounts have no public card link.");
    });

    it("hides 'Copy Public Link' and shows search indexing opt out notice when searchIndexingOptOut is true", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={mockTasteData}
          siteUrl="https://kanon.example.com"
          publicPageEnabled={true}
          isAccountPublic={true}
          searchIndexingOptOut={true}
        />
      );

      expect(html).not.toContain("Copy Public Link");
      expect(html).toContain(
        "Accounts opted out of search indexing have no public card link."
      );
    });

    it("renders warning note when any selected pick has verdict < 3", () => {
      // In mockTasteData, t1 has verdict: 2 and is selected in default picks
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={mockTasteData}
          siteUrl="https://kanon.example.com"
          publicPageEnabled={true}
          isAccountPublic={true}
          searchIndexingOptOut={false}
        />
      );

      expect(html).toContain(
        "Favourites you haven&#x27;t rated Recommended or Masterpiece aren&#x27;t shown on the public card."
      );
    });

    it("buildPublicCardUrl builds correct stateless URL filtering ineligible picks", () => {
      const url = buildPublicCardUrl({
        origin: "https://kanon.example.com",
        username: "alice",
        theme: "graphite",
        switches: {
          showHeader: true,
          showTasteTitle: true,
          showTopPicks: true,
          showGenres: true,
          showVerdicts: true,
          showStats: true,
          showTasteCircle: false,
          showCredit: true,
        },
        candidates: mockTasteData.candidates,
        selectedPickIds: ["t1", "t2", "t3"],
      });

      // t1 has verdict 2 -> excluded. t2 has verdict 4 (monster), t3 has verdict 3 (cyberpunk) -> included
      expect(url).toBe(
        "https://kanon.example.com/u/alice/card?theme=graphite&sections=picks,genres,verdicts,stats&picks=monster,cyberpunk"
      );
    });

    it("buildPublicCardUrl respects disabled sections", () => {
      const url = buildPublicCardUrl({
        origin: "https://kanon.example.com",
        username: "alice",
        theme: "outline",
        switches: {
          showHeader: true,
          showTasteTitle: true,
          showTopPicks: false,
          showGenres: true,
          showVerdicts: false,
          showStats: true,
          showTasteCircle: false,
          showCredit: true,
        },
        candidates: mockTasteData.candidates,
        selectedPickIds: ["t2", "t3"],
      });

      expect(url).toBe(
        "https://kanon.example.com/u/alice/card?theme=outline&sections=genres,stats&picks=monster,cyberpunk"
      );
    });

    it("buildPublicCardUrl includes badges in sections param when showBadges is enabled", () => {
      const url = buildPublicCardUrl({
        origin: "https://kanon.example.com",
        username: "alice",
        theme: "midnight",
        switches: {
          showHeader: true,
          showTasteTitle: true,
          showTopPicks: true,
          showGenres: true,
          showBadges: true,
          showVerdicts: true,
          showStats: true,
          showTasteCircle: false,
          showCredit: true,
        },
        candidates: mockTasteData.candidates,
        selectedPickIds: ["t2"],
      });

      expect(url).toBe(
        "https://kanon.example.com/u/alice/card?theme=midnight&sections=picks,genres,badges,verdicts,stats&picks=monster"
      );
    });

    it("buildPublicCardUrl omits badges when showBadges is false", () => {
      const url = buildPublicCardUrl({
        origin: "https://kanon.example.com",
        username: "alice",
        theme: "midnight",
        switches: {
          showHeader: true,
          showTasteTitle: true,
          showTopPicks: true,
          showGenres: true,
          showBadges: false,
          showVerdicts: true,
          showStats: true,
          showTasteCircle: false,
          showCredit: true,
        },
        candidates: mockTasteData.candidates,
        selectedPickIds: ["t2"],
      });

      expect(url).not.toContain("badges");
    });
  });

  describe("Badges Section Integration & Builder Switch", () => {
    const dataWithBadges: TasteCardData = {
      ...mockTasteData,
      featuredBadges: [
        { key: "founding_member", name: "Founding Member", icon: "Sparkles" },
        { key: "first_verdict", name: "First Verdict", icon: "Star" },
      ],
    };

    it("Builder switch is disabled with 'Earn and feature badges first' hint when user has no featured badges", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={{ ...mockTasteData, featuredBadges: [] }}
          siteUrl="https://example.com"
        />
      );

      expect(html).toContain("Earn and feature badges first");
      expect(html).toContain('id="switch-badges"');
      // Disabled button element for the switch
      expect(html).toMatch(/id="switch-badges"[^>]*disabled/);
    });

    it("Builder switch is disabled with 'Badges aren\'t available yet' hint when admin disables badges", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={{ ...mockTasteData, featuredBadges: [] }}
          siteUrl="https://example.com"
          badgesDisabledHint="Badges aren't available yet"
        />
      );

      expect(html).toContain("Badges aren&#x27;t available yet");
      expect(html).toMatch(/id="switch-badges"[^>]*disabled/);
    });

    it("Builder switch is enabled with no disabled hint when user has featured badges", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder data={dataWithBadges} siteUrl="https://example.com" />
      );

      expect(html).not.toContain("Earn and feature badges first");
      expect(html).not.toContain("Badges aren&#x27;t available yet");
      // The switch input should NOT be disabled
      expect(html).not.toMatch(/id="switch-badges"[^>]*disabled/);
    });

    it("Builder shows 'No room in Square' hint under Badges switch when Badges is ON, size is Square, and card is crowded", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={dataWithBadges}
          siteUrl="https://example.com"
          initialSize="square"
          initialSwitches={{
            showBadges: true,
            showTopPicks: true,
            showGenres: true,
            showVerdicts: true,
          }}
        />
      );

      expect(html).toContain(
        "No room in Square. Try Portrait or Story, or turn off a section."
      );
      expect(html).toContain('data-testid="badges-square-crowded-hint"');
    });

    it("Builder hides 'No room in Square' hint when size is Portrait or Story", () => {
      const htmlPortrait = renderToStaticMarkup(
        <TasteCardBuilder
          data={dataWithBadges}
          siteUrl="https://example.com"
          initialSize="portrait"
          initialSwitches={{
            showBadges: true,
            showTopPicks: true,
            showGenres: true,
            showVerdicts: true,
          }}
        />
      );
      expect(htmlPortrait).not.toContain(
        "No room in Square. Try Portrait or Story, or turn off a section."
      );

      const htmlStory = renderToStaticMarkup(
        <TasteCardBuilder
          data={dataWithBadges}
          siteUrl="https://example.com"
          initialSize="story"
          initialSwitches={{
            showBadges: true,
            showTopPicks: true,
            showGenres: true,
            showVerdicts: true,
          }}
        />
      );
      expect(htmlStory).not.toContain(
        "No room in Square. Try Portrait or Story, or turn off a section."
      );
    });

    it("Builder hides 'No room in Square' hint when Badges switch is OFF", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={dataWithBadges}
          siteUrl="https://example.com"
          initialSize="square"
          initialSwitches={{
            showBadges: false,
            showTopPicks: true,
            showGenres: true,
            showVerdicts: true,
          }}
        />
      );

      expect(html).not.toContain(
        "No room in Square. Try Portrait or Story, or turn off a section."
      );
    });

    it("Builder hides 'No room in Square' hint when card is not crowded (e.g. top picks OFF)", () => {
      const html = renderToStaticMarkup(
        <TasteCardBuilder
          data={dataWithBadges}
          siteUrl="https://example.com"
          initialSize="square"
          initialSwitches={{
            showBadges: true,
            showTopPicks: false,
            showGenres: true,
            showVerdicts: true,
          }}
        />
      );

      expect(html).not.toContain(
        "No room in Square. Try Portrait or Story, or turn off a section."
      );
    });

    it("isTasteCardSquareCrowded shared helper returns true only for crowded square cards and false otherwise", () => {
      const crowdedSwitches = {
        showHeader: true,
        showTasteTitle: true,
        showTopPicks: true,
        showGenres: true,
        showBadges: true,
        showVerdicts: true,
        showStats: false,
        showTasteCircle: false,
        showCredit: true,
      };

      // Square + picks > 0 + genres > 0 + verdicts -> true
      expect(
        isTasteCardSquareCrowded({
          size: "square",
          switches: crowdedSwitches,
          selectedPickCount: 2,
          topGenreCount: 3,
        })
      ).toBe(true);

      // Portrait -> false
      expect(
        isTasteCardSquareCrowded({
          size: "portrait",
          switches: crowdedSwitches,
          selectedPickCount: 2,
          topGenreCount: 3,
        })
      ).toBe(false);

      // Top picks turned off -> false
      expect(
        isTasteCardSquareCrowded({
          size: "square",
          switches: { ...crowdedSwitches, showTopPicks: false },
          selectedPickCount: 2,
          topGenreCount: 3,
        })
      ).toBe(false);

      // No genres -> false
      expect(
        isTasteCardSquareCrowded({
          size: "square",
          switches: crowdedSwitches,
          selectedPickCount: 2,
          topGenreCount: 0,
        })
      ).toBe(false);
    });

    it("TasteCard renders badge names only when showBadges is true and featuredBadges exist", () => {
      const html = renderToStaticMarkup(
        <TasteCard
          data={dataWithBadges}
          size="portrait"
          switches={{
            showHeader: true,
            showTasteTitle: true,
            showTopPicks: true,
            showGenres: true,
            showBadges: true,
            showVerdicts: true,
            showStats: true,
            showTasteCircle: false,
            showCredit: true,
          }}
        />
      );

      expect(html).toContain('data-testid="card-section-badges"');
      expect(html).toContain("Founding Member");
      expect(html).toContain("First Verdict");
    });

    it("TasteCard omits badges when showBadges switch is false", () => {
      const html = renderToStaticMarkup(
        <TasteCard
          data={dataWithBadges}
          size="portrait"
          switches={{
            showHeader: true,
            showTasteTitle: true,
            showTopPicks: true,
            showGenres: true,
            showBadges: false,
            showVerdicts: true,
            showStats: true,
            showTasteCircle: false,
            showCredit: true,
          }}
        />
      );

      expect(html).not.toContain('data-testid="card-section-badges"');
      expect(html).not.toContain("Founding Member");
      expect(html).not.toContain("First Verdict");
    });

    it("TasteCard hides badges in Square size when space is crowded (picks, genres, and verdicts/stats active)", () => {
      const html = renderToStaticMarkup(
        <TasteCard
          data={dataWithBadges}
          size="square"
          switches={{
            showHeader: true,
            showTasteTitle: true,
            showTopPicks: true,
            showGenres: true,
            showBadges: true,
            showVerdicts: true,
            showStats: true,
            showTasteCircle: false,
            showCredit: true,
          }}
        />
      );

      // Crowded in square: picks + genres + verdicts/stats -> badges hidden to prevent collision
      expect(html).not.toContain('data-testid="card-section-badges"');
      expect(html).not.toContain("Founding Member");
    });

    it("TasteCard displays badges in Square size when space is not crowded (e.g., top picks off)", () => {
      const html = renderToStaticMarkup(
        <TasteCard
          data={dataWithBadges}
          size="square"
          switches={{
            showHeader: true,
            showTasteTitle: true,
            showTopPicks: false,
            showGenres: true,
            showBadges: true,
            showVerdicts: true,
            showStats: true,
            showTasteCircle: false,
            showCredit: true,
          }}
        />
      );

      expect(html).toContain('data-testid="card-section-badges"');
      expect(html).toContain("Founding Member");
    });

    it("renders each size (Square, Portrait, Story) and theme (Midnight, Graphite, Outline) without throwing", () => {
      const sizes = ["square", "portrait", "story"] as const;
      const themes = ["midnight", "graphite", "outline"] as const;

      for (const size of sizes) {
        for (const theme of themes) {
          expect(() => {
            renderToStaticMarkup(
              <TasteCard
                data={dataWithBadges}
                size={size}
                theme={theme}
                switches={{
                  showHeader: true,
                  showTasteTitle: true,
                  showTopPicks: false,
                  showGenres: true,
                  showBadges: true,
                  showVerdicts: true,
                  showStats: true,
                  showTasteCircle: false,
                  showCredit: true,
                }}
              />
            );
          }).not.toThrow();
        }
      }
    });

    it("non-featured badges never appear in TasteCard output", () => {
      // data only has featuredBadges; even if other badges exist in system, only data.featuredBadges are rendered
      const dataWithOnlyOne: TasteCardData = {
        ...mockTasteData,
        featuredBadges: [
          { key: "founding_member", name: "Founding Member", icon: "Sparkles" },
        ],
      };

      const html = renderToStaticMarkup(
        <TasteCard
          data={dataWithOnlyOne}
          size="portrait"
          switches={{
            showHeader: true,
            showTasteTitle: true,
            showTopPicks: true,
            showGenres: true,
            showBadges: true,
            showVerdicts: true,
            showStats: true,
            showTasteCircle: false,
            showCredit: true,
          }}
        />
      );

      expect(html).toContain("Founding Member");
      expect(html).not.toContain("Taste Pioneer");
      expect(html).not.toContain("Review Rookie");
      expect(html).not.toContain("Collection Starter");
    });
  });
});
