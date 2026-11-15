import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TastePage from "./page";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  getTasteMatches,
  getUnratedTitlesForViewer,
} from "@/features/taste/queries";
import { getHotTakesForViewer } from "@/features/taste/hot-takes";
import { getCachedTasteCardConfigSetting } from "@/features/admin/settings-query";

// MOCK-ONLY STATIC RENDER TESTS FOR /taste PAGE:
// Verifies all states, filters, empty community, and strict verdict privacy rules.

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/features/taste/queries", () => ({
  getTasteMatches: vi.fn(),
  getUnratedTitlesForViewer: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/features/taste/hot-takes", () => ({
  getHotTakesForViewer: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedTasteCircleConfigSetting: vi.fn().mockResolvedValue({
    value: {
      enabled: true,
      minShared: 5,
      minTypeShared: 3,
      minMatchPercent: 70,
      gateRatings: 5,
      goalRatings: 10,
      cacheMinutes: 15,
      baselinePercent: 65,
      summaryEnabled: true,
      shareEnabled: true,
      twinEnabled: true,
      twinMinPercent: 85,
      twinMinShared: 25,
      hotTakesEnabled: true,
      hotTakeMinRaters: 20,
      hotTakeMinGap: 1.5,
      groupEnabled: true,
      groupMaxMembers: 4,
    },
    updatedAt: new Date(),
  }),
  getCachedTasteCardConfigSetting: vi.fn().mockResolvedValue({
    success: true,
    value: {
      enabled: true,
      minRatings: 10,
    },
  }),
}));

vi.mock("@/db", () => ({
  db: {
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    }),
  },
}));

vi.mock("@/hooks/use-require-auth", () => ({
  useRequireAuth: () => ({
    requireAuth: (fn: () => void) => fn(),
  }),
}));

describe("/taste Page Rendering (Mock-only)", () => {
  const mockedGetCurrentUser = vi.mocked(getCurrentUser);
  const mockedGetTasteMatches = vi.mocked(getTasteMatches);
  const mockedGetUnratedTitles = vi.mocked(getUnratedTitlesForViewer);
  const mockedGetHotTakes = vi.mocked(getHotTakesForViewer);

  const mockViewer = {
    user: { id: "viewer-123", email: "viewer@example.com" },
    profile: {
      id: "viewer-123",
      username: "viewer",
      displayName: "Viewer",
      avatarColor: "text-primary",
      role: "user",
      isSuspended: false,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetCurrentUser.mockResolvedValue(mockViewer as unknown as never);
  });

  it("redirects unauthenticated user to /login?next=/taste", async () => {
    mockedGetCurrentUser.mockResolvedValueOnce(null);

    await expect(TastePage({})).rejects.toThrow("REDIRECT:/login?next=/taste");
  });

  it("renders status 'off' when matching engine is disabled by admin switch", async () => {
    mockedGetTasteMatches.mockResolvedValueOnce({
      status: "off",
      reason: "disabled",
    });

    const jsx = await TastePage({});
    const html = renderToStaticMarkup(jsx);

    expect(html).toContain("Taste Circle");
    expect(html).toContain("People whose verdicts agree with yours");
    expect(html).toContain("Taste Circle is currently unavailable");
  });

  it("renders status 'off' when viewer has opted out", async () => {
    mockedGetTasteMatches.mockResolvedValueOnce({
      status: "off",
      reason: "opted_out",
    });

    const jsx = await TastePage({});
    const html = renderToStaticMarkup(jsx);

    expect(html).toContain("You have turned Taste Circle off");
    expect(html).toContain('href="/settings?tab=privacy#taste-circle"');
  });

  it("renders status 'locked' with progress bar, link to /browse, and rating picker", async () => {
    mockedGetTasteMatches.mockResolvedValueOnce({
      status: "locked",
      ratedCount: 2,
      gate: 5,
      goal: 10,
    });
    mockedGetUnratedTitles.mockResolvedValueOnce([
      {
        id: "title-unrated-1",
        slug: "frieren",
        title: "Frieren: Beyond Journey's End",
        type: "anime",
        year: 2023,
        format: "tv",
        coverImageUrl: null,
      },
    ]);

    const jsx = await TastePage({});
    const html = renderToStaticMarkup(jsx);

    expect(html).toContain("Rate 3 more titles to open Taste Circle");
    expect(html).toContain("2 rated");
    expect(html).toContain("5 needed");
    expect(html).toContain('href="/browse"');
    expect(html).toContain("Browse titles");

    // Rating picker rendered on locked state
    expect(html).toContain("Titles to Rate");
    expect(html).toContain("Frieren");
    expect(html).toContain("Select your verdict");
  });

  it("renders status 'ok' with progress bar towards goal, ranked rows, and follow buttons without rating picker", async () => {
    mockedGetTasteMatches.mockResolvedValueOnce({
      status: "ok",
      matches: [
        {
          id: "cand-1",
          username: "otakuking",
          displayName: "Otaku King",
          avatarColor: "text-primary",
          matchPercent: 92,
          sharedCount: 26,
          confidence: "very_solid",
          lowVariety: false,
        },
        {
          id: "cand-2",
          username: "mangafan",
          displayName: "Manga Fan",
          avatarColor: "text-cyan",
          matchPercent: 84,
          sharedCount: 12,
          confidence: "solid",
          lowVariety: true,
        },
        {
          id: "cand-3",
          username: "novelreader",
          displayName: "Novel Reader",
          avatarColor: "text-purple",
          matchPercent: 78,
          sharedCount: 7,
          confidence: "early_read",
          lowVariety: false,
        },
      ],
      total: 3,
      ratedCount: 6,
      goal: 10,
    });

    const jsx = await TastePage({});
    const html = renderToStaticMarkup(jsx);

    // Goal progress bar
    expect(html).toContain("rated. Rate");
    expect(html).toContain("more to improve your chances of finding matches.");

    // Rating picker must NOT be rendered on ok state
    expect(html).not.toContain("Titles to Rate");

    // Match 1
    expect(html).toContain("Otaku King");
    expect(html).toContain("@otakuking");
    expect(html).toContain("92%");
    expect(html).toContain("26 shared titles");
    expect(html).toContain("Very solid");

    // Match 2 with lowVariety
    expect(html).toContain("Manga Fan");
    expect(html).toContain("@mangafan");
    expect(html).toContain("84%");
    expect(html).toContain("12 shared titles");
    expect(html).toContain("Solid");
    expect(html).toContain("Rates mostly one verdict");

    // Match 3
    expect(html).toContain("Novel Reader");
    expect(html).toContain("@novelreader");
    expect(html).toContain("78%");
    expect(html).toContain("7 shared titles");
    expect(html).toContain("Early read");

    // Follow button
    expect(html).toContain("Follow");

    // Viewer low variety nudge absent for balanced distribution
    expect(html).not.toContain(
      "Most of your ratings are the same verdict. Rating a few titles differently gives better matches."
    );
  });

  it("renders rate-more nudge when viewer has low variety in verdicts", async () => {
    mockedGetTasteMatches.mockResolvedValueOnce({
      status: "ok",
      matches: [],
      total: 0,
      ratedCount: 12,
      goal: 10,
      viewerLowVariety: true,
    });

    const jsx = await TastePage({});
    const html = renderToStaticMarkup(jsx);

    expect(html).toContain(
      "Most of your ratings are the same verdict. Rating a few titles differently gives better matches."
    );
  });

  it("renders empty community state when total matches is fewer than 3", async () => {
    mockedGetTasteMatches.mockResolvedValueOnce({
      status: "ok",
      matches: [
        {
          id: "cand-1",
          username: "solomatch",
          displayName: "Solo Match",
          avatarColor: "text-primary",
          matchPercent: 85,
          sharedCount: 10,
          confidence: "solid",
          lowVariety: false,
        },
      ],
      total: 1,
      ratedCount: 10,
      goal: 10,
    });

    const jsx = await TastePage({});
    const html = renderToStaticMarkup(jsx);

    expect(html).toContain("Your circle is still forming");
    expect(html).toContain("Rate more titles and invite friends");
    expect(html).toContain("Copy invite link");
  });

  it("passes media type parameter when selecting a type pill", async () => {
    mockedGetTasteMatches.mockResolvedValueOnce({
      status: "ok",
      matches: [],
      total: 0,
      ratedCount: 10,
      goal: 10,
    });

    const searchParams = Promise.resolve({ type: "anime" });
    const jsx = await TastePage({ searchParams });
    const html = renderToStaticMarkup(jsx);

    expect(mockedGetTasteMatches).toHaveBeenCalledWith(
      "viewer-123",
      expect.objectContaining({ type: "anime" })
    );

    // Media type pills rendered
    expect(html).toContain("All");
    expect(html).toContain("Anime");
    expect(html).toContain("Manga");
    expect(html).toContain("Manhwa");
    expect(html).toContain("Novels");
  });

  it("strictly enforces privacy: output never contains a verdict value or forbidden fields", async () => {
    mockedGetTasteMatches.mockResolvedValueOnce({
      status: "ok",
      matches: [
        {
          id: "cand-1",
          username: "privacytest",
          displayName: "Privacy Test",
          avatarColor: "text-primary",
          matchPercent: 90,
          sharedCount: 15,
          confidence: "solid",
          lowVariety: false,
        },
      ],
      total: 1,
      ratedCount: 10,
      goal: 10,
    });

    const jsx = await TastePage({});
    const html = renderToStaticMarkup(jsx);

    // Strict privacy assertions: forbidden verdict tiers or fields must never leak into HTML
    expect(html).not.toMatch(/\b(Skip|Decent|Recommended|Masterpiece)\b/);
    expect(html).not.toContain("rawPoints");
    expect(html).not.toContain("k_factor");
    expect(html).not.toContain("rankScore");
    expect(html).not.toContain("baseline");
    expect(html).not.toContain("pair_cache");
  });

  describe("Your Taste Twin highlighted card at top of /taste", () => {
    it("renders 'Your taste twin' card when a match qualifies (best qualifying match in ranking order)", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [
          {
            id: "cand-twin",
            username: "twinuser",
            displayName: "Twin User",
            avatarColor: "text-primary",
            matchPercent: 92,
            sharedCount: 30,
            confidence: "very_solid",
            lowVariety: false,
            isTasteTwin: true,
          },
          {
            id: "cand-other",
            username: "regularuser",
            displayName: "Regular User",
            avatarColor: "text-cyan",
            matchPercent: 75,
            sharedCount: 15,
            confidence: "solid",
            lowVariety: false,
            isTasteTwin: false,
          },
        ],
        total: 2,
        ratedCount: 10,
        goal: 10,
      });

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      // Card rendered
      expect(html).toContain("Your Taste Twin");
      expect(html).toContain("Twin User");
      expect(html).toContain("@twinuser");
      expect(html).toContain("92%");
      expect(html).toContain("30 shared titles");
      expect(html).toContain('href="/taste/compare/twinuser"');
      expect(html).toContain("Compare");
    });

    it("does NOT render 'Your taste twin' card when no match qualifies", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [
          {
            id: "cand-1",
            username: "regular1",
            displayName: "Regular 1",
            avatarColor: "text-primary",
            matchPercent: 80,
            sharedCount: 20,
            confidence: "solid",
            lowVariety: false,
            isTasteTwin: false,
          },
        ],
        total: 1,
        ratedCount: 10,
        goal: 10,
      });

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toContain("Your Taste Twin");
      expect(html).not.toContain('data-testid="taste-twin-card"');
    });

    it("contains zero nested links or buttons in the page output when twin card is rendered", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [
          {
            id: "cand-twin",
            username: "twinuser",
            displayName: "Twin User",
            avatarColor: "text-primary",
            matchPercent: 95,
            sharedCount: 40,
            confidence: "very_solid",
            lowVariety: false,
            isTasteTwin: true,
          },
        ],
        total: 1,
        ratedCount: 10,
        goal: 10,
      });

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<a\b/i);
      expect(html).not.toMatch(/<button\b[^>]*>(?:(?!<\/button>).)*<a\b/i);
      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<button\b/i);
    });
  });

  describe("Hot Takes Section (Mock-only)", () => {
    const mockHotTakes = [
      {
        id: "t-1",
        title: "Controversial Masterpiece",
        slug: "controversial-masterpiece",
        type: "anime" as const,
        year: 2023,
        coverImageUrl: null,
        viewerVerdict: 4 as const,
        communityVerdictLabel: "Skip" as const,
      },
      {
        id: "t-2",
        title: "Overrated Classic",
        slug: "overrated-classic",
        type: "manga" as const,
        year: 2020,
        coverImageUrl: null,
        viewerVerdict: 1 as const,
        communityVerdictLabel: "Masterpiece" as const,
      },
    ];

    it("renders 'Your hot takes' section with title, viewer verdict, and community leans label when returned", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [],
        total: 0,
        ratedCount: 10,
        goal: 10,
      });
      mockedGetHotTakes.mockResolvedValueOnce(mockHotTakes);

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Your Hot Takes");
      expect(html).toContain('data-testid="hot-takes-section"');
      expect(html).toContain("Controversial Masterpiece");
      expect(html).toContain("Community leans Skip");
      expect(html).toContain("Overrated Classic");
      expect(html).toContain("Community leans Masterpiece");
      expect(html).toContain('href="/title/controversial-masterpiece"');
      expect(html).toContain('href="/title/overrated-classic"');
    });

    it("does NOT render 'Your hot takes' section when hotTakes is empty", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [],
        total: 0,
        ratedCount: 10,
        goal: 10,
      });
      mockedGetHotTakes.mockResolvedValueOnce([]);

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toContain("Your Hot Takes");
      expect(html).not.toContain('data-testid="hot-takes-section"');
    });

    it("strictly protects privacy: never contains another user's verdict, exact float average, or rater count", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [],
        total: 0,
        ratedCount: 10,
        goal: 10,
      });
      mockedGetHotTakes.mockResolvedValueOnce(mockHotTakes);

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      // Verify no exact float averages or rater counts are disclosed
      expect(html).not.toMatch(/\b(?:average|avg|score)\s*[:=]?\s*\d+\.\d+/i);
      expect(html).not.toMatch(/\b\d+\s*(?:raters|ratings|votes|reviews)\b/i);
      expect(html).not.toMatch(/\b\d+\.\d+\s*\/\s*4\b/);
      expect(html).not.toMatch(/\b\d+\.\d+\s*\/\s*10\b/);
    });

    it("contains zero nested links or buttons in the page output when hot takes section is rendered", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [],
        total: 0,
        ratedCount: 10,
        goal: 10,
      });
      mockedGetHotTakes.mockResolvedValueOnce(mockHotTakes);

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<a\b/i);
      expect(html).not.toMatch(/<button\b[^>]*>(?:(?!<\/button>).)*<a\b/i);
      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<button\b/i);
    });
  });

  describe("Group Circles Link (Mock-only)", () => {
    it("renders 'Compare a group' link on /taste when status is ok", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [],
        total: 0,
        ratedCount: 10,
        goal: 10,
      });

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Compare a group");
      expect(html).toContain('href="/taste/group"');
    });
  });

  describe("Taste Card Header Entry Point (Mock-only)", () => {
    it("renders 'My Taste Card' link on /taste when taste_card_config is enabled", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [],
        total: 0,
        ratedCount: 10,
        goal: 10,
      });

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain('data-testid="taste-header-card-link"');
      expect(html).toContain('href="/card"');
      expect(html).toContain("My Taste Card");
    });

    it("hides 'My Taste Card' link on /taste when taste_card_config is disabled", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [],
        total: 0,
        ratedCount: 10,
        goal: 10,
      });
      vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValueOnce({
        success: true,
        value: { enabled: false, minRatings: 10, publicPageEnabled: false },
      });

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toContain('data-testid="taste-header-card-link"');
    });

    it("stacks heading and actions on mobile and allows actions to wrap", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [],
        total: 0,
        ratedCount: 10,
        goal: 10,
      });

      const jsx = await TastePage({});
      const html = renderToStaticMarkup(jsx);

      // Mobile stacked layout with responsive sm:flex-row
      expect(html).toContain(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      );
      // Action row wraps on narrow screens without overflow
      expect(html).toContain("flex flex-wrap items-center gap-2");
      // Links remain intact
      expect(html).toContain('href="/card"');
      expect(html).toContain('href="/taste/group"');
    });
  });
});
