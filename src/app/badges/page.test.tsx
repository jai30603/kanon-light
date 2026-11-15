import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import BadgesPage from "./page";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getCachedBadgesConfigSetting } from "@/features/admin/settings-query";
import { getUserBadges } from "@/features/badges/queries";
import { evaluateBadgesForUser } from "@/features/badges/evaluate";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedBadgesConfigSetting: vi.fn(),
}));

vi.mock("@/features/badges/queries", () => ({
  getUserBadges: vi.fn(),
}));

vi.mock("@/features/badges/evaluate", () => ({
  evaluateBadgesForUser: vi.fn(),
}));

describe("Badges Server Route (/badges)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated visitor to /login?next=/badges", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    await expect(BadgesPage()).rejects.toThrow("REDIRECT:/login?next=/badges");
  });

  it("renders calm disabled state when badges feature is turned off in settings", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: { id: "user-123", username: "testuser" },
    } as unknown as never);

    vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
      success: true,
      value: {
        enabled: false,
        disabledKeys: [],
        foundingCutoff: null,
      },
    });

    const pageResult = await BadgesPage();
    const html = renderToStaticMarkup(pageResult);

    expect(html).toContain("Badges aren&#x27;t available yet");
    expect(html).toContain(
      "Milestone achievements are currently being configured"
    );
    expect(html).toContain("Return to Feed");
  });

  it("evaluates badges for the user, loads earned badges, and excludes disabledKeys when enabled", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: { id: "user-123", username: "testuser" },
    } as unknown as never);

    vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
      success: true,
      value: {
        enabled: true,
        disabledKeys: ["news_scout"],
        foundingCutoff: "2026-06-01T00:00:00.000Z",
      },
    });

    vi.mocked(evaluateBadgesForUser).mockResolvedValue({
      awarded: [],
    } as unknown as never);

    vi.mocked(getUserBadges).mockResolvedValue([
      {
        key: "first_verdict",
        name: "First Verdict",
        description: "Rated your first title.",
        icon: "Star",
        category: "ratings",
        earnedAt: new Date("2026-01-01T00:00:00Z"),
        featuredPosition: 1,
      },
    ]);

    const pageResult = await BadgesPage();
    const html = renderToStaticMarkup(pageResult);

    // Verify evaluator was called for the session user
    expect(evaluateBadgesForUser).toHaveBeenCalledWith("user-123");

    // Verify page content rendered
    expect(html).toContain("Badges");
    expect(html).toContain("First Verdict");
    // "news_scout" is in disabledKeys, so it shouldn't be in the list
    expect(html).not.toContain("News Scout");
  });

  it("handles evaluator errors gracefully without crashing the page", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "user-123" },
      profile: { id: "user-123", username: "testuser" },
    } as unknown as never);

    vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
      success: true,
      value: {
        enabled: true,
        disabledKeys: [],
        foundingCutoff: null,
      },
    });

    vi.mocked(evaluateBadgesForUser).mockRejectedValue(
      new Error("Evaluation timeout")
    );

    vi.mocked(getUserBadges).mockResolvedValue([]);

    // Should not throw, should render smoothly
    const pageResult = await BadgesPage();
    const html = renderToStaticMarkup(pageResult);

    expect(html).toContain("Badges");
  });
});
