import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TasteGroupPage from "./page";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getTasteMatches } from "@/features/taste/queries";
import { getTasteGroupData } from "@/features/taste/group";

// MOCK-ONLY TESTS FOR /taste/group PAGE:
// Verifies eligibility gates, fail-closed privacy, error handling,
// member verdict masking, and zero member-vs-member disclosures.

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/features/taste/queries", () => ({
  getTasteMatches: vi.fn(),
}));

vi.mock("@/features/taste/group", () => ({
  getTasteGroupData: vi.fn(),
}));

describe("/taste/group Page Rendering (Mock-only)", () => {
  const mockedGetCurrentUser = vi.mocked(getCurrentUser);
  const mockedGetTasteMatches = vi.mocked(getTasteMatches);
  const mockedGetTasteGroupData = vi.mocked(getTasteGroupData);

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

  const sampleGroupData = {
    viewer: {
      id: "viewer-123",
      username: "viewer",
      displayName: "Viewer",
      avatarColor: "text-primary",
    },
    members: [
      {
        id: "m-1",
        username: "alice",
        displayName: "Alice",
        avatarColor: "text-accent-fg",
        matchPercent: 88,
        sharedCount: 15,
        confidence: "solid" as const,
        isTasteTwin: true,
        canViewPerTitleVerdicts: true,
      },
      {
        id: "m-2",
        username: "bob",
        displayName: "Bob",
        avatarColor: "text-primary",
        matchPercent: 72,
        sharedCount: 10,
        confidence: "solid" as const,
        isTasteTwin: false,
        canViewPerTitleVerdicts: false, // Private library: verdict masked!
      },
    ],
    totalGroupTitles: 4,
    agreedTitles: [
      {
        id: "t-1",
        slug: "masterpiece-title",
        title: "Masterpiece Title",
        type: "anime" as const,
        year: 2024,
        coverImageUrl: null,
        minVerdict: 3,
        maxVerdict: 4,
        spread: 1,
        viewerVerdict: 4,
        memberVerdicts: [
          {
            userId: "m-1",
            username: "alice",
            verdict: 4,
            canView: true,
          },
          {
            userId: "m-2",
            username: "bob",
            verdict: null,
            canView: false, // Masked
          },
        ],
      },
    ],
    splitTitles: [
      {
        id: "t-2",
        slug: "divisive-title",
        title: "Divisive Title",
        type: "manga" as const,
        year: 2021,
        coverImageUrl: null,
        minVerdict: 1,
        maxVerdict: 4,
        spread: 3,
        viewerVerdict: 1,
        memberVerdicts: [
          {
            userId: "m-1",
            username: "alice",
            verdict: 4,
            canView: true,
          },
          {
            userId: "m-2",
            username: "bob",
            verdict: null,
            canView: false, // Masked
          },
        ],
      },
    ],
    totalAgreedCount: 1,
    totalSplitCount: 1,
    agreeLimit: 10,
    splitLimit: 10,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetCurrentUser.mockResolvedValue(mockViewer as unknown as never);
    mockedGetTasteMatches.mockResolvedValue({
      status: "ok",
      matches: [],
      total: 0,
      ratedCount: 10,
      goal: 10,
    });
  });

  it("redirects unauthenticated viewer to /login?next=/taste/group", async () => {
    mockedGetCurrentUser.mockResolvedValueOnce(null);

    await expect(TasteGroupPage({})).rejects.toThrow(
      "REDIRECT:/login?next=/taste/group"
    );
  });

  describe("Fail-closed eligibility: every failure throws identical notFound()", () => {
    it("returns notFound when getTasteGroupData returns status 'not_found' (one bad member poisons whole page)", async () => {
      mockedGetTasteGroupData.mockResolvedValueOnce({ status: "not_found" });

      await expect(
        TasteGroupPage({ searchParams: Promise.resolve({ with: "alice,bob" }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });
  });

  describe("Member Count Validation & Picker State", () => {
    it("renders picker form when with param is missing", async () => {
      mockedGetTasteMatches.mockResolvedValueOnce({
        status: "ok",
        matches: [
          {
            id: "m-1",
            username: "alice",
            displayName: "Alice",
            avatarColor: "text-primary",
            matchPercent: 85,
            sharedCount: 12,
            confidence: "solid",
            lowVariety: false,
            isTasteTwin: true,
          },
        ],
        total: 1,
        ratedCount: 10,
        goal: 10,
      });

      const jsx = await TasteGroupPage({});
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Compare a Group");
      expect(html).toContain('data-testid="group-picker-form"');
      expect(html).toContain("alice");
    });

    it("renders validation message when fewer than 2 members are provided", async () => {
      mockedGetTasteGroupData.mockResolvedValueOnce({
        status: "invalid_count",
        min: 2,
        max: 4,
        count: 1,
        viewer: sampleGroupData.viewer,
      });

      const jsx = await TasteGroupPage({
        searchParams: Promise.resolve({ with: "alice" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Too few members selected");
      expect(html).toContain('data-testid="group-validation-error"');
    });

    it("renders validation message when more than max members are provided", async () => {
      mockedGetTasteGroupData.mockResolvedValueOnce({
        status: "invalid_count",
        min: 2,
        max: 4,
        count: 5,
        viewer: sampleGroupData.viewer,
      });

      const jsx = await TasteGroupPage({
        searchParams: Promise.resolve({ with: "u1,u2,u3,u4,u5" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Too many members selected");
      expect(html).toContain('data-testid="group-validation-error"');
    });
  });

  describe("Group Circles View (status ok)", () => {
    it("renders group header, viewer card, and member cards", async () => {
      mockedGetTasteGroupData.mockResolvedValueOnce({
        status: "ok",
        data: sampleGroupData,
      });

      const jsx = await TasteGroupPage({
        searchParams: Promise.resolve({ with: "alice,bob" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Group Circle");
      expect(html).toContain("@alice");
      expect(html).toContain("@bob");
      expect(html).toContain("88%");
      expect(html).toContain("72%");
    });

    it("renders 'Not enough titles you all rated yet' when totalGroupTitles < 3", async () => {
      mockedGetTasteGroupData.mockResolvedValueOnce({
        status: "ok",
        data: {
          ...sampleGroupData,
          totalGroupTitles: 2,
          agreedTitles: [],
          splitTitles: [],
          totalAgreedCount: 0,
          totalSplitCount: 0,
        },
      });

      const jsx = await TasteGroupPage({
        searchParams: Promise.resolve({ with: "alice,bob" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Not enough titles you all rated yet");
      expect(html).toContain('data-testid="group-low-titles-state"');
      expect(html).not.toContain("Everyone Agrees");
      expect(html).not.toContain("Split Verdicts");
    });

    it("strictly respects library rule: masks member verdict when canViewPerTitleVerdicts is false", async () => {
      mockedGetTasteGroupData.mockResolvedValueOnce({
        status: "ok",
        data: sampleGroupData,
      });

      const jsx = await TasteGroupPage({
        searchParams: Promise.resolve({ with: "alice,bob" }),
      });
      const html = renderToStaticMarkup(jsx);

      // Alice has canView = true: her verdict badge is shown
      expect(html).toContain("@alice:");

      // Bob has canView = false: his verdict is masked with "Rated"
      expect(html).toContain("@bob:");
      expect(html).toContain("Rated");
    });

    it("strictly preserves privacy: NEVER displays match percentages between other members", async () => {
      mockedGetTasteGroupData.mockResolvedValueOnce({
        status: "ok",
        data: sampleGroupData,
      });

      const jsx = await TasteGroupPage({
        searchParams: Promise.resolve({ with: "alice,bob" }),
      });
      const html = renderToStaticMarkup(jsx);

      // Matches only shown relative to viewer ("shared with you")
      expect(html).toContain("shared with you");
      expect(html).not.toMatch(/alice.*matches.*bob/i);
      expect(html).not.toMatch(/bob.*matches.*alice/i);
    });

    it("renders zero nested links or buttons in the page output", async () => {
      mockedGetTasteGroupData.mockResolvedValueOnce({
        status: "ok",
        data: sampleGroupData,
      });

      const jsx = await TasteGroupPage({
        searchParams: Promise.resolve({ with: "alice,bob" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<a\b/i);
      expect(html).not.toMatch(/<button\b[^>]*>(?:(?!<\/button>).)*<a\b/i);
      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<button\b/i);
    });
  });

  describe("Disabled Kill Switch State", () => {
    it("renders disabled message when status is 'off'", async () => {
      mockedGetTasteGroupData.mockResolvedValueOnce({ status: "off" });

      const jsx = await TasteGroupPage({
        searchParams: Promise.resolve({ with: "alice,bob" }),
      });
      const html = renderToStaticMarkup(jsx);

      expect(html).toContain("Group Circles are currently disabled");
    });
  });
});

