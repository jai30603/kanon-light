import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TasteCircleView } from "@/components/taste/taste-circle-view";
import { appSettingSchemas } from "@/lib/validation/settings";
import TastePage from "@/app/taste/page";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getTasteMatches } from "@/features/taste/queries";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import type { TasteMatchItem } from "@/features/taste/queries";

// MOCK-ONLY TESTS FOR TASTE CIRCLE VIEW & PAGE INTEGRATION:
// Verifies static render, gating rules, URL param fallback, type filter integration,
// phone limit of 8 vs desktop 12 via layout input, privacy/field restrictions, and config backwards compatibility.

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
  getCachedTasteCircleConfigSetting: vi.fn(),
  getCachedTasteCardConfigSetting: vi.fn().mockResolvedValue({
    success: true,
    value: { enabled: true, minRatings: 10 },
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

function makeMatches(count: number): TasteMatchItem[] {
  const matches: TasteMatchItem[] = [];
  for (let i = 1; i <= count; i++) {
    matches.push({
      id: `user-${i}`,
      username: `user_${i}`,
      displayName: `User ${i}`,
      avatarColor: "#2ef2a8",
      matchPercent: Math.min(99, 70 + i * 2),
      sharedCount: 10 + i,
      confidence: "solid",
      lowVariety: false,
      isTasteTwin: i === 1,
    });
  }
  return matches;
}

describe("Taste Circle View (Mock-only)", () => {
  const mockedGetCurrentUser = vi.mocked(getCurrentUser);
  const mockedGetTasteMatches = vi.mocked(getTasteMatches);
  const mockedGetConfig = vi.mocked(getCachedTasteCircleConfigSetting);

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

  const defaultAdminConfig = {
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
    notificationsEnabled: true,
    notifyCooldownDays: 7,
    circleEnabled: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetCurrentUser.mockResolvedValue(mockViewer as unknown as never);
    mockedGetConfig.mockResolvedValue({
      success: true,
      value: defaultAdminConfig,
    });
  });

  describe("1. Static Render of Circle View", () => {
    it("renders sibling anchors for each node, with zero nested <a> or <button> tags", () => {
      const matches = makeMatches(5);
      const html = renderToStaticMarkup(
        <TasteCircleView matches={matches} layoutMode="desktop" />
      );

      // Verify center node
      expect(html).toContain('data-testid="desktop-center-node"');
      expect(html).toContain("You");

      // Verify node sibling anchors
      for (const m of matches) {
        expect(html).toContain(`href="/taste/compare/${m.username}"`);
        expect(html).toContain(
          `aria-label="${m.displayName}, ${m.matchPercent}% match"`
        );
        expect(html).toContain(`${m.matchPercent}%`);
      }

      // Sibling anchors check: No <a> inside another <a>
      const nestedAnchorRegex = /<a[^>]*>(?:(?!<\/a>)[\s\S])*<a[^>]*>/i;
      expect(nestedAnchorRegex.test(html)).toBe(false);

      // No <a> inside <button>
      const anchorInsideButtonRegex =
        /<button[^>]*>(?:(?!<\/button>)[\s\S])*<a[^>]*>/i;
      expect(anchorInsideButtonRegex.test(html)).toBe(false);
    });

    it("includes accessible <title> and keyboard focus indicators for SVG nodes", () => {
      const matches = makeMatches(3);
      const html = renderToStaticMarkup(
        <TasteCircleView matches={matches} layoutMode="desktop" />
      );

      expect(html).toContain("<title>User 1: 72% match</title>");
      expect(html).toContain("focus-visible:ring-ring");
    });
  });

  describe("2. Phone Limit of 8 vs Desktop 12 Enforced by Layout Input (Not CSS)", () => {
    it("strictly limits nodes to 8 for phone layout and 12 for desktop layout via layout input", () => {
      const matches15 = makeMatches(15);

      // Phone mode layout
      const phoneHtml = renderToStaticMarkup(
        <TasteCircleView matches={matches15} layoutMode="phone" />
      );
      // In phone mode, only 8 nodes are generated into SVG markup
      const phoneNodesCount = (
        phoneHtml.match(/data-testid="phone-node-user_\d+"/g) || []
      ).length;
      expect(phoneNodesCount).toBe(8);

      // Desktop mode layout
      const desktopHtml = renderToStaticMarkup(
        <TasteCircleView matches={matches15} layoutMode="desktop" />
      );
      // In desktop mode, up to 12 nodes are generated into SVG markup
      const desktopNodesCount = (
        desktopHtml.match(/data-testid="desktop-node-user_\d+"/g) || []
      ).length;
      expect(desktopNodesCount).toBe(12);
    });
  });

  describe("3. Privacy: Output Contains No Field Outside Allowed Match Fields", () => {
    it("never renders verdicts, shared titles, ratings counts or unallowed fields in circle view", () => {
      const matches = makeMatches(4);
      const html = renderToStaticMarkup(
        <TasteCircleView matches={matches} layoutMode="desktop" />
      );

      // Should not contain raw verdict labels
      expect(html).not.toContain("Masterpiece");
      expect(html).not.toContain("Recommended");
      expect(html).not.toContain("Decent");
      expect(html).not.toContain("Skip");

      // Should not contain "shared titles" count label
      expect(html).not.toContain("shared titles");
      expect(html).not.toContain("ratings");
    });
  });

  describe("4. Old Configs Backwards Compatibility", () => {
    it("defaults circleEnabled to false for existing stored configs that lack this key", () => {
      const oldConfigWithoutCircle = {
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
        notificationsEnabled: true,
        notifyCooldownDays: 7,
      };

      const parsed = appSettingSchemas.taste_circle_config.safeParse(
        oldConfigWithoutCircle
      );
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.circleEnabled).toBe(false);
      }
    });
  });

  describe("5. Page Integration & Gating on /taste", () => {
    it("renders circle view when circleEnabled=true, matches >= 3, and view=circle", async () => {
      const matches = makeMatches(4);
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches,
        total: 4,
        ratedCount: 15,
        goal: 10,
      });

      const page = await TastePage({
        searchParams: Promise.resolve({ view: "circle" }),
      });
      const html = renderToStaticMarkup(page);

      // Switch is rendered
      expect(html).toContain('data-testid="taste-view-switch"');
      // Circle diagram is rendered
      expect(html).toContain('data-testid="taste-circle-view-container"');
      expect(html).toContain("Closer to the center means a closer match.");
    });

    it("hides circle switch and falls back to list view when circleEnabled is false", async () => {
      mockedGetConfig.mockResolvedValueOnce({
        success: true,
        value: { ...defaultAdminConfig, circleEnabled: false },
      });

      const matches = makeMatches(4);
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches,
        total: 4,
        ratedCount: 15,
        goal: 10,
      });

      const page = await TastePage({
        searchParams: Promise.resolve({ view: "circle" }),
      });
      const html = renderToStaticMarkup(page);

      // Switch must NOT be rendered
      expect(html).not.toContain('data-testid="taste-view-switch"');
      // Circle diagram must NOT be rendered
      expect(html).not.toContain('data-testid="taste-circle-view-container"');
      // List view is rendered
      expect(html).toContain('role="feed"');
    });

    it("hides circle switch and falls back to list view when matches < 3", async () => {
      const matches = makeMatches(2);
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches,
        total: 2,
        ratedCount: 15,
        goal: 10,
      });

      const page = await TastePage({
        searchParams: Promise.resolve({ view: "circle" }),
      });
      const html = renderToStaticMarkup(page);

      // Switch must NOT be rendered
      expect(html).not.toContain('data-testid="taste-view-switch"');
      expect(html).not.toContain('data-testid="taste-circle-view-container"');
    });

    it("falls back to list view when view param is invalid (e.g. view=invalid)", async () => {
      const matches = makeMatches(4);
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches,
        total: 4,
        ratedCount: 15,
        goal: 10,
      });

      const page = await TastePage({
        searchParams: Promise.resolve({ view: "invalid_param" }),
      });
      const html = renderToStaticMarkup(page);

      // Switch is visible (since circleEnabled=true & matches>=3)
      expect(html).toContain('data-testid="taste-view-switch"');
      // But list is the active view
      expect(html).toContain('role="feed"');
      expect(html).not.toContain('data-testid="taste-circle-view-container"');
    });

    it("updates diagram nodes when media type filter changes", async () => {
      const animeMatches = [
        {
          id: "anime-user-1",
          username: "anime_fan",
          displayName: "Anime Fan",
          avatarColor: "#2ef2a8",
          matchPercent: 91,
          sharedCount: 8,
          confidence: "solid" as const,
          lowVariety: false,
        },
        {
          id: "anime-user-2",
          username: "anime_lover",
          displayName: "Anime Lover",
          avatarColor: "#3b82f6",
          matchPercent: 86,
          sharedCount: 7,
          confidence: "solid" as const,
          lowVariety: false,
        },
        {
          id: "anime-user-3",
          username: "anime_watcher",
          displayName: "Anime Watcher",
          avatarColor: "#eab308",
          matchPercent: 82,
          sharedCount: 6,
          confidence: "solid" as const,
          lowVariety: false,
        },
      ];

      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: animeMatches,
        total: 3,
        ratedCount: 15,
        goal: 10,
      });

      const page = await TastePage({
        searchParams: Promise.resolve({ type: "anime", view: "circle" }),
      });
      const html = renderToStaticMarkup(page);

      // Check that anime-specific matches are in the SVG
      expect(html).toContain('href="/taste/compare/anime_fan"');
      expect(html).toContain('href="/taste/compare/anime_lover"');
      expect(html).toContain('href="/taste/compare/anime_watcher"');
    });
  });
});
