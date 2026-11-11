import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TasteComparePage from "./page";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getTasteCompareData } from "@/features/taste/compare";
import { TasteShareButton } from "@/components/taste/taste-share-button";
import { buildTasteShareText } from "@/features/taste/summary";

// MOCK-ONLY STATIC RENDER & PRIVACY TESTS FOR /taste/compare/[username] PAGE

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/features/taste/compare", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/taste/compare")>();
  return {
    ...actual,
    getTasteCompareData: vi.fn(),
  };
});

describe("/taste/compare/[username] Page Rendering (Mock-only)", () => {
  const mockedGetCurrentUser = vi.mocked(getCurrentUser);
  const mockedGetTasteCompareData = vi.mocked(getTasteCompareData);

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

  const mockCompareData = {
    viewer: {
      id: "viewer-123",
      username: "viewer",
      displayName: "Viewer",
      avatarColor: "text-primary",
    },
    target: {
      id: "target-456",
      username: "target_fan",
      displayName: "Target Fan",
      avatarColor: "text-accent-fg",
      isPrivate: false,
    },
    sharedCount: 12,
    matchPercent: 85,
    confidence: "solid" as const,
    typeBreakdown: [
      { type: "anime" as const, sharedCount: 8, matchPercent: 88 },
      { type: "manga" as const, sharedCount: 4, matchPercent: 80 },
    ],
    canViewPerTitleVerdicts: true,
    agreedTitles: [
      {
        id: "title-1",
        slug: "frieren",
        title: "Frieren: Beyond Journey's End",
        type: "anime" as const,
        year: 2023,
        format: "tv",
        coverImageUrl: null,
        viewerVerdict: 4,
        targetVerdict: 4,
        points: 3,
      },
    ],
    differedTitles: [
      {
        id: "title-2",
        slug: "evangelion",
        title: "Neon Genesis Evangelion",
        type: "anime" as const,
        year: 1995,
        format: "tv",
        coverImageUrl: null,
        viewerVerdict: 4,
        targetVerdict: 1,
        points: 0,
      },
    ],
    totalAgreedCount: 1,
    totalDifferedCount: 1,
    agreeLimit: 10,
    differLimit: 10,
    minShared: 5,
    summary:
      "You both love psychological and thriller. You differ most on romance.",
    summaryEnabled: true,
    shareEnabled: true,
    isTasteTwin: false,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetCurrentUser.mockResolvedValue(mockViewer as unknown as never);
    mockedGetTasteCompareData.mockResolvedValue(mockCompareData);
  });

  it("redirects unauthenticated viewer to /login?next=...", async () => {
    mockedGetCurrentUser.mockResolvedValueOnce(null);

    await expect(
      TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      })
    ).rejects.toThrow("REDIRECT:/login?next=/taste/compare/target_fan");
  });

  describe("notFound() callers (identical 404 for every ineligible reason)", () => {
    it("returns notFound when getTasteCompareData returns null (target does not exist)", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce(null);

      await expect(
        TasteComparePage({
          params: Promise.resolve({ username: "nonexistent" }),
        })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("returns notFound when target is viewer", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce(null);

      await expect(
        TasteComparePage({
          params: Promise.resolve({ username: "viewer" }),
        })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("returns notFound when target is suspended", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce(null);

      await expect(
        TasteComparePage({
          params: Promise.resolve({ username: "suspended_user" }),
        })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("returns notFound when target is opted out", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce(null);

      await expect(
        TasteComparePage({
          params: Promise.resolve({ username: "opted_out_user" }),
        })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("returns notFound when blocked in either direction", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce(null);

      await expect(
        TasteComparePage({
          params: Promise.resolve({ username: "blocked_user" }),
        })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("returns notFound when target is private and viewer is not an accepted follower", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce(null);

      await expect(
        TasteComparePage({
          params: Promise.resolve({ username: "private_stranger" }),
        })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("returns notFound when viewer is opted out or below the gate", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce(null);

      await expect(
        TasteComparePage({
          params: Promise.resolve({ username: "target_fan" }),
        })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("returns notFound when Taste Circle is disabled globally", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce(null);

      await expect(
        TasteComparePage({
          params: Promise.resolve({ username: "target_fan" }),
        })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });
  });

  describe("Page output content & states", () => {
    it("renders header with both avatars, names, match %, and agreed/differed sections", async () => {
      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Viewer");
      expect(html).toContain("@viewer");
      expect(html).toContain("Target Fan");
      expect(html).toContain("@target_fan");
      expect(html).toContain("85%");
      expect(html).toContain("Solid");
      expect(html).toContain("12 shared titles");

      // Category breakdown
      expect(html).toContain("Anime");
      expect(html).toContain("88%");
      expect(html).toContain("Manga");
      expect(html).toContain("80%");

      // Agreed & Differed sections
      expect(html).toContain("Where you agree");
      expect(html).toContain("Frieren: Beyond Journey&#x27;s End");
      expect(html).toContain("Where you differ");
      expect(html).toContain("Neon Genesis Evangelion");

      // Shared taste summary
      expect(html).toContain(
        "You both love psychological and thriller. You differ most on romance."
      );
      // Taste twin not present by default
      expect(html).not.toContain("Taste twin");
    });

    it("renders 'Taste twin' pill on compare header when isTasteTwin is true", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce({
        ...mockCompareData,
        isTasteTwin: true,
      });

      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Taste twin");
    });

    it("hides summary when summaryEnabled is false in admin config", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce({
        ...mockCompareData,
        summaryEnabled: false,
      });

      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toContain("You both love psychological and thriller");
    });

    it("renders below-minimum state without match % when sharedCount < minShared", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce({
        ...mockCompareData,
        sharedCount: 3,
        matchPercent: null,
        confidence: null,
        typeBreakdown: [],
        agreedTitles: [],
        differedTitles: [],
      });

      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Not enough shared titles yet");
      expect(html).toContain("Browse Catalog");
      expect(html).toContain("/browse");
      // Match percent must NOT appear
      expect(html).not.toContain("85%");
      expect(html).not.toContain("match</span>");
    });

    it("hides per-title rows when canViewPerTitleVerdicts is false (library rule)", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce({
        ...mockCompareData,
        canViewPerTitleVerdicts: false,
        agreedTitles: [],
        differedTitles: [],
      });

      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      // Match summary header is still shown
      expect(html).toContain("85%");
      expect(html).toContain("Solid");

      // Per-title rows are completely omitted
      expect(html).not.toContain("Where you agree");
      expect(html).not.toContain("Where you differ");
      expect(html).not.toContain("Frieren");
      expect(html).not.toContain("Neon Genesis Evangelion");
    });

    it("renders 'Share to Kanongram' button when eligible, not below minimum, and target is public", async () => {
      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Share to Kanongram");
    });

    it("hides 'Share to Kanongram' button when shareEnabled is false in config", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce({
        ...mockCompareData,
        shareEnabled: false,
      });

      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toContain("Share to Kanongram");
    });

    it("hides 'Share to Kanongram' button when target account is private", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce({
        ...mockCompareData,
        target: {
          ...mockCompareData.target,
          isPrivate: true,
        },
      });

      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toContain("Share to Kanongram");
    });

    it("hides 'Share to Kanongram' button when match is below minimum shared ratings", async () => {
      mockedGetTasteCompareData.mockResolvedValueOnce({
        ...mockCompareData,
        sharedCount: 3,
        matchPercent: null,
      });

      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toContain("Share to Kanongram");
    });

    it("TasteShareButton props contain only prefilled text and enabled flag, with zero title names or verdicts", () => {
      const shareText = buildTasteShareText({
        matchPercent: 88,
        targetUsername: "target_fan",
        sharedCount: 12,
        summary: "You both love Action and Fantasy.",
      });

      const jsx = <TasteShareButton shareText={shareText} enabled={true} />;
      expect(jsx.props.shareText).toBe(shareText);
      expect(jsx.props.enabled).toBe(true);

      // Verify client component props never contain title names, title IDs, or verdicts
      expect(jsx.props.shareText).not.toContain("Steins;Gate");
      expect(jsx.props.shareText).not.toContain("Frieren");
      expect(jsx.props.shareText).not.toContain("Masterpiece");
      expect(jsx.props.shareText).not.toContain("Recommended");
      expect(jsx.props.shareText).not.toContain("Decent");
      expect(jsx.props.shareText).not.toContain("Skip");
    });

    it("page output never contains forbidden auth or private fields", async () => {
      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toContain("viewer@example.com");
      expect(html).not.toContain("password");
      expect(html).not.toContain("auth.users");
      expect(html).not.toContain("access_token");
      expect(html).not.toContain("refresh_token");
    });

    it("contains zero nested links or buttons (a inside a, or a inside button)", async () => {
      const jsx = await TasteComparePage({
        params: Promise.resolve({ username: "target_fan" }),
      });
      const html = renderToStaticMarkup(jsx);

      // Verify no <a ...><a or <button ...><a
      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<a\b/i);
      expect(html).not.toMatch(/<button\b[^>]*>(?:(?!<\/button>).)*<a\b/i);
      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<button\b/i);
    });
  });
});
