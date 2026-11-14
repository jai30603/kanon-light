import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TasteCardPage from "./page";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getCachedTasteCardConfigSetting } from "@/features/admin/settings-query";
import { getTasteCardData } from "@/features/taste-card/queries";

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
      verdictCounts: { 1: 0, 2: 1, 3: 2, 4: 1 },
      verdictPercentages: {
        skip: 0,
        decent: 25,
        recommended: 50,
        masterpiece: 25,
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
      verdictCounts: { 1: 1, 2: 2, 3: 5, 4: 4 },
      verdictPercentages: {
        skip: 8,
        decent: 17,
        recommended: 42,
        masterpiece: 33,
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
});
