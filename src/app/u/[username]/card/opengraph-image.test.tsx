import { describe, it, expect, vi, beforeEach } from "vitest";
import Image, {
  size,
  contentType,
  runtime,
  revalidate,
  getOgCardModel,
} from "./opengraph-image";
import * as publicFeature from "@/features/taste-card/public";

vi.mock("@/features/taste-card/public", async (importOriginal) => {
  const actual = await importOriginal<typeof publicFeature>();
  return {
    ...actual,
    getPublicTasteCard: vi.fn(),
  };
});

describe("OpenGraph Image Generator (/u/[username]/card/opengraph-image)", () => {
  const mockPublicResult: publicFeature.PublicTasteCardResult = {
    data: {
      profile: {
        displayName: "Asuka Langley",
        username: "asuka",
        avatarColor: "text-red-500",
        createdAt: "2026-01-01T00:00:00.000Z",
        memberSinceFormatted: "Jan 2026",
      },
      verdictCounts: { 1: 0, 2: 0, 3: 1, 4: 4, 5: 5, 6: 2 },
      verdictPercentages: {
        skip: 0,
        not_for_me: 0,
        one_time: 8,
        solid: 33,
        masterpiece: 42,
        goated: 17,
      },
      totalRatings: 12,
      totalReviews: 5,
      genreStats: {
        topGenres: [
          { name: "Mecha", slug: "mecha", count: 8, highCount: 7 },
          {
            name: "Psychological",
            slug: "psychological",
            count: 7,
            highCount: 6,
          },
          { name: "Drama", slug: "drama", count: 6, highCount: 5 },
        ],
        distinctGenreCount: 6,
        topGenreShare: 0.67,
      },
      candidates: [
        {
          id: "t1",
          slug: "evangelion",
          title: "Neon Genesis Evangelion",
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
        showBadges: false,
      },
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exports required metadata config: size, contentType, runtime, revalidate, default function", () => {
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
    expect(runtime).toBe("nodejs");
    expect(revalidate).toBe(3600);
    expect(typeof Image).toBe("function");
  });

  it("getOgCardModel extracts full model for eligible user without bestMatchPercent or counterpart data", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(
      mockPublicResult
    );

    const model = await getOgCardModel("asuka");

    expect(model.kind).toBe("user");
    if (model.kind === "user") {
      expect(model.username).toBe("asuka");
      expect(model.displayName).toBe("Asuka Langley");
      expect(model.tasteTitle.title).toBeDefined();
      expect(model.tasteTitle.sentence).toBeDefined();
      expect(model.totalRatings).toBe(12);
      expect(model.topGenres).toEqual(["Mecha", "Psychological", "Drama"]);
      expect(model.topPicks).toEqual(["Neon Genesis Evangelion"]);
      // Invariant: bestMatchPercent is never included
      expect("bestMatchPercent" in model).toBe(false);

      const serialized = JSON.stringify(model);
      expect(serialized).not.toContain("counterpart");
      expect(serialized).not.toContain("other_user");
      expect(serialized).not.toContain("bestMatch");
    }
  });

  it("getOgCardModel returns identical generic fallback for all ineligible conditions containing no username", async () => {
    // 1. Missing user
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);
    const resMissing = await getOgCardModel("nonexistent_user");

    // 2. Private account
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);
    const resPrivate = await getOgCardModel("private_user");

    // 3. Suspended account
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);
    const resSuspended = await getOgCardModel("suspended_user");

    // 4. Opted-out of search indexing
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);
    const resOptedOut = await getOgCardModel("opted_out_user");

    // 5. Disabled public pages
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);
    const resDisabled = await getOgCardModel("disabled_user");

    // 6. Too few ratings
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);
    const resTooFew = await getOgCardModel("too_few_user");

    // All return identical generic model
    expect(resMissing).toEqual({ kind: "generic", siteHost: null });
    expect(resPrivate).toEqual(resMissing);
    expect(resSuspended).toEqual(resMissing);
    expect(resOptedOut).toEqual(resMissing);
    expect(resDisabled).toEqual(resMissing);
    expect(resTooFew).toEqual(resMissing);

    // Serialization contains zero username traces
    expect(JSON.stringify(resMissing)).not.toContain("nonexistent_user");
    expect(JSON.stringify(resMissing)).not.toContain("private_user");
  });

  it("Image() default function returns ImageResponse with image/png for eligible user", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(
      mockPublicResult
    );

    const response = await Image({
      params: Promise.resolve({ username: "asuka" }),
    });

    expect(response).toBeDefined();
    expect(response.headers.get("content-type")).toContain("image/png");
  });

  it("Image() default function returns ImageResponse with image/png for ineligible fallback", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue(null);

    const response = await Image({
      params: Promise.resolve({ username: "ineligible" }),
    });

    expect(response).toBeDefined();
    expect(response.headers.get("content-type")).toContain("image/png");
  });

  it("Image() default function renders correctly when featuredBadges are present on data", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue({
      ...mockPublicResult,
      data: {
        ...mockPublicResult.data,
        featuredBadges: [
          { key: "founding_member", name: "Founding Member", icon: "Sparkles" },
        ],
      },
    });

    const response = await Image({
      params: Promise.resolve({ username: "asuka" }),
    });

    expect(response).toBeDefined();
    expect(response.headers.get("content-type")).toContain("image/png");
  });

  it("Image() default function renders correctly when featuredBadges are absent on data", async () => {
    vi.mocked(publicFeature.getPublicTasteCard).mockResolvedValue({
      ...mockPublicResult,
      data: {
        ...mockPublicResult.data,
        featuredBadges: undefined,
      },
    });

    const response = await Image({
      params: Promise.resolve({ username: "asuka" }),
    });

    expect(response).toBeDefined();
    expect(response.headers.get("content-type")).toContain("image/png");
  });
});
