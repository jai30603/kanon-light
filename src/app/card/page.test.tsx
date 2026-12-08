import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TasteCardPage from "./page";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  getCachedTasteCardConfigSetting,
  getCachedBadgesConfigSetting,
} from "@/features/admin/settings-query";
import { getTasteCardData } from "@/features/taste-card/queries";
import { evaluateBadgesForUser } from "@/features/badges/evaluate";
import { getFeaturedBadges } from "@/features/badges/queries";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedTasteCardConfigSetting: vi.fn(),
  getCachedBadgesConfigSetting: vi.fn(),
}));

vi.mock("@/features/badges/evaluate", () => ({
  evaluateBadgesForUser: vi.fn(),
}));

vi.mock("@/features/badges/queries", () => ({
  getFeaturedBadges: vi.fn(),
}));

vi.mock("@/features/taste-card/queries", () => ({
  getTasteCardData: vi.fn(),
}));

vi.mock("@/features/seo/rules", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/seo/rules")>();
  return {
    ...actual,
    getSiteUrl: vi.fn(() => "https://example.com"),
  };
});

describe("Taste Card Server Route (/card)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, disabledKeys: [], foundingCutoff: null },
    });
    vi.mocked(getFeaturedBadges).mockResolvedValue([]);
  });

  it("redirects unauthenticated visitor to /login?returnTo=/card", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    await expect(TasteCardPage()).rejects.toThrow(
      "REDIRECT:/login?returnTo=/card"
    );
  });

  it("renders disabled state when master switch is off", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: {
        id: "user-123",
        username: "testuser",
        isPrivate: false,
        searchIndexingOptOut: false,
      },
    } as unknown as never);

    vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: false, minRatings: 10, publicPageEnabled: false },
    });

    const page = await TasteCardPage();
    const html = renderToStaticMarkup(page);

    expect(html).toContain('data-testid="taste-card-disabled"');
    expect(html).toContain("Taste Cards are currently disabled");
  });

  it("renders locked state when user's total ratings are below minRatings", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: {
        id: "user-123",
        username: "testuser",
        isPrivate: false,
        searchIndexingOptOut: false,
      },
    } as unknown as never);

    vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, minRatings: 10, publicPageEnabled: false },
    });

    vi.mocked(getTasteCardData).mockResolvedValue({
      profile: {
        displayName: "Bob",
        username: "bob",
        avatarColor: "text-blue-500",
        createdAt: "2026-01-01T00:00:00Z",
        memberSinceFormatted: "Jan 2026",
      },
      verdictCounts: { 1: 0, 2: 0, 3: 1, 4: 2, 5: 1, 6: 0 },
      verdictPercentages: {
        skip: 0,
        not_for_me: 0,
        one_time: 25,
        solid: 50,
        masterpiece: 25,
        goated: 0,
      },
      totalRatings: 4, // 4 < 10
      totalReviews: 1,
      genreStats: { topGenres: [], distinctGenreCount: 0, topGenreShare: 0 },
      candidates: [],
      bestMatchPercent: null,
    });

    const page = await TasteCardPage();
    const html = renderToStaticMarkup(page);

    expect(html).toContain('data-testid="taste-card-locked"');
    expect(html).toContain("Rate at least 10 titles to unlock your Taste Card");
    expect(html).toContain("You&#x27;ve rated 4 so far");
    expect(html).toContain("Browse Titles");
  });

  it("renders builder when user meets rating threshold", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: {
        id: "user-123",
        username: "testuser",
        isPrivate: false,
        searchIndexingOptOut: false,
      },
    } as unknown as never);

    vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, minRatings: 10, publicPageEnabled: false },
    });

    vi.mocked(getTasteCardData).mockResolvedValue({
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
      totalRatings: 12, // 12 >= 10
      totalReviews: 3,
      genreStats: {
        topGenres: [{ name: "Sci-Fi", slug: "sci-fi", count: 6, highCount: 5 }],
        distinctGenreCount: 4,
        topGenreShare: 0.5,
      },
      candidates: [
        {
          id: "t1",
          title: "Steins;Gate",
          type: "anime",
          source: "masterpiece",
        },
      ],
      bestMatchPercent: 88,
    });

    const page = await TasteCardPage();
    const html = renderToStaticMarkup(page);

    expect(html).toContain('data-testid="taste-card-unlocked"');
    expect(html).toContain("Only you see this page");
    expect(html).toContain("My Taste Card");
  });

  it("evaluates badges for owner and passes featured badges to builder", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: {
        id: "user-123",
        username: "testuser",
        isPrivate: false,
        searchIndexingOptOut: false,
      },
    } as unknown as never);

    vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, minRatings: 10, publicPageEnabled: false },
    });

    vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, disabledKeys: [], foundingCutoff: null },
    });

    vi.mocked(getFeaturedBadges).mockResolvedValue([
      {
        key: "founding_member",
        name: "Founding Member",
        description: "Early member",
        icon: "Sparkles",
        category: "founding",
        earnedAt: new Date(),
        featuredPosition: 1,
      },
    ]);

    vi.mocked(getTasteCardData).mockResolvedValue({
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
      totalReviews: 3,
      genreStats: {
        topGenres: [{ name: "Sci-Fi", slug: "sci-fi", count: 6, highCount: 5 }],
        distinctGenreCount: 4,
        topGenreShare: 0.5,
      },
      candidates: [],
      bestMatchPercent: null,
    });

    const page = await TasteCardPage();
    const html = renderToStaticMarkup(page);

    expect(evaluateBadgesForUser).toHaveBeenCalledWith("user-123");
    expect(getFeaturedBadges).toHaveBeenCalledWith("user-123");
    expect(html).toContain('data-testid="taste-card-unlocked"');
  });

  it("sets badgesDisabledHint to 'Badges aren\'t available yet' when badges config is disabled", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: {
        id: "user-123",
        username: "testuser",
        isPrivate: false,
        searchIndexingOptOut: false,
      },
    } as unknown as never);

    vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, minRatings: 10, publicPageEnabled: false },
    });

    vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: false, disabledKeys: [], foundingCutoff: null },
    });

    vi.mocked(getTasteCardData).mockResolvedValue({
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
      totalReviews: 3,
      genreStats: { topGenres: [], distinctGenreCount: 0, topGenreShare: 0 },
      candidates: [],
      bestMatchPercent: null,
    });

    const page = await TasteCardPage();
    const html = renderToStaticMarkup(page);

    expect(html).toContain("Badges aren&#x27;t available yet");
  });

  it("sets badgesDisabledHint to 'Earn and feature badges first' when badges enabled but user has none featured", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: {
        id: "user-123",
        username: "testuser",
        isPrivate: false,
        searchIndexingOptOut: false,
      },
    } as unknown as never);

    vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, minRatings: 10, publicPageEnabled: false },
    });

    vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, disabledKeys: [], foundingCutoff: null },
    });

    vi.mocked(getFeaturedBadges).mockResolvedValue([]);

    vi.mocked(getTasteCardData).mockResolvedValue({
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
      totalReviews: 3,
      genreStats: { topGenres: [], distinctGenreCount: 0, topGenreShare: 0 },
      candidates: [],
      bestMatchPercent: null,
    });

    const page = await TasteCardPage();
    const html = renderToStaticMarkup(page);

    expect(html).toContain("Earn and feature badges first");
  });

  it("does not crash if evaluateBadgesForUser throws an error", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: {
        id: "user-123",
        username: "testuser",
        isPrivate: false,
        searchIndexingOptOut: false,
      },
    } as unknown as never);

    vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, minRatings: 10, publicPageEnabled: false },
    });

    vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
      success: true,
      value: { enabled: true, disabledKeys: [], foundingCutoff: null },
    });

    vi.mocked(evaluateBadgesForUser).mockRejectedValue(new Error("DB error"));
    vi.mocked(getFeaturedBadges).mockResolvedValue([]);

    vi.mocked(getTasteCardData).mockResolvedValue({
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
      totalReviews: 3,
      genreStats: { topGenres: [], distinctGenreCount: 0, topGenreShare: 0 },
      candidates: [],
      bestMatchPercent: null,
    });

    const page = await TasteCardPage();
    const html = renderToStaticMarkup(page);

    expect(html).toContain('data-testid="taste-card-unlocked"');
  });
});
