import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PublicTasteCardPage, { generateMetadata } from "./page";
import * as opengraphModule from "./opengraph-image";
import * as publicFeature from "@/features/taste-card/public";
import * as authGetUser from "@/lib/auth/get-user";
import type { User } from "@supabase/supabase-js";
import type { Profile } from "@/db/schema";

const notFoundMock = vi.fn();
vi.mock("next/navigation", () => ({
  notFound: () => {
    notFoundMock();
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/features/taste-card/public", async (importOriginal) => {
  const actual = await importOriginal<typeof publicFeature>();
  return {
    ...actual,
    getPublicTasteCard: vi.fn(),
  };
});

describe("Public Taste Card Page (/u/[username]/card)", () => {
  const mockPublicData: publicFeature.PublicTasteCardResult = {
    data: {
      profile: {
        displayName: "Asuka",
        username: "asuka",
        avatarColor: "text-red-500",
        createdAt: "2026-01-01T00:00:00.000Z",
        memberSinceFormatted: "Jan 2026",
      },
      verdictCounts: { 1: 2, 2: 3, 3: 5, 4: 10 },
      verdictPercentages: {
        skip: 10,
        decent: 15,
        recommended: 25,
        masterpiece: 50,
      },
      totalRatings: 20,
      totalReviews: 5,
      genreStats: {
        topGenres: [
          {
            name: "Psychological",
            slug: "psychological",
            count: 12,
            highCount: 10,
          },
          { name: "Drama", slug: "drama", count: 10, highCount: 8 },
        ],
        distinctGenreCount: 5,
        topGenreShare: 0.6,
      },
      candidates: [
        {
          id: "t1",
          slug: "evangelion",
          title: "Evangelion",
          type: "anime",
          source: "masterpiece",
          verdict: 4,
        },
      ],
      bestMatchPercent: null,
    },
    options: {
      theme: "midnight",
      sections: ["picks", "genres", "verdicts", "stats"],
      selectedPickSlugs: ["evangelion"],
      selectedPickIds: ["t1"],
      switches: {
        showHeader: true,
        showTasteTitle: true,
        showTopPicks: true,
        showGenres: true,
        showVerdicts: true,
        showStats: true,
        showCredit: true,
        showTasteCircle: false,
      },
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders TasteCard and CTA link to /signup for logged-out visitors", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(
      mockPublicData
    );
    vi.mocked(authGetUser.getCurrentUser).mockResolvedValue(null);

    const jsx = await PublicTasteCardPage({
      params: Promise.resolve({ username: "asuka" }),
      searchParams: Promise.resolve({}),
    });

    const html = renderToStaticMarkup(jsx);

    // Header & wordmark
    expect(html).toContain("KANON LIGHT");
    expect(html).toContain("Asuka");
    expect(html).toContain("@asuka");

    // CTA button points to /signup
    expect(html).toContain('href="/signup"');
    expect(html).toContain("Create your own Taste Card");
  });

  it("renders CTA link to /card for authenticated logged-in viewers", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(
      mockPublicData
    );
    vi.mocked(authGetUser.getCurrentUser).mockResolvedValue({
      user: { id: "viewer-123" } as unknown as User,
      profile: { id: "viewer-123", username: "viewer" } as unknown as Profile,
    });

    const jsx = await PublicTasteCardPage({
      params: Promise.resolve({ username: "asuka" }),
      searchParams: Promise.resolve({}),
    });

    const html = renderToStaticMarkup(jsx);

    expect(html).toContain('href="/card"');
    expect(html).toContain("Create your own Taste Card");
  });

  it("calls notFound() for ineligible cases (missing, private, suspended, low ratings)", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);

    await expect(
      PublicTasteCardPage({
        params: Promise.resolve({ username: "ineligible_user" }),
        searchParams: Promise.resolve({}),
      })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(notFoundMock).toHaveBeenCalled();
  });
});

describe("Public Taste Card Metadata & OpenGraph", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates user-specific metadata with robots index:false and follow:false when eligible", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue({
      data: {
        profile: { username: "shinji" },
      } as unknown as publicFeature.PublicTasteCardResult["data"],
      options: {} as unknown as publicFeature.PublicTasteCardResult["options"],
    });

    const meta = await generateMetadata({
      params: Promise.resolve({ username: "shinji" }),
      searchParams: Promise.resolve({}),
    });

    expect(meta.title).toBe("@shinji's Taste Card on Kanon Light");
    expect(meta.robots).toEqual({ index: false, follow: false });
    const ogImages = meta.openGraph?.images as Array<{ url: string | URL }>;
    expect(ogImages?.[0]?.url).toBe("/u/shinji/card/opengraph-image");
  });

  it("generates generic metadata with robots index:false when ineligible (no existence oracle)", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);

    const meta = await generateMetadata({
      params: Promise.resolve({ username: "unknown_user" }),
      searchParams: Promise.resolve({}),
    });

    expect(meta.title).toBe("Taste Card — Kanon Light");
    expect(meta.robots).toEqual({ index: false, follow: false });
    const ogImages = meta.openGraph?.images as Array<{ url: string | URL }>;
    expect(ogImages?.[0]?.url).toBe("/u/unknown_user/card/opengraph-image");
  });

  it("verifies opengraph-image module exports, dimensions, and fallbacks", async () => {
    expect(opengraphModule.size).toEqual({ width: 1200, height: 630 });
    expect(opengraphModule.contentType).toBe("image/png");
    expect(opengraphModule.runtime).toBe("nodejs");
    expect(opengraphModule.revalidate).toBe(3600);
    expect(typeof opengraphModule.default).toBe("function");

    // Generic fallback image generation
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);
    const genericResponse = await opengraphModule.default({
      params: Promise.resolve({ username: "ineligible_user" }),
    });

    expect(genericResponse).toBeDefined();
    expect(genericResponse.headers.get("content-type")).toContain("image/png");
  });
});
