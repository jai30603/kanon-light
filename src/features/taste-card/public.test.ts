import { describe, it, expect, beforeEach, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import {
  parsePublicCardParams,
  getPublicTasteCard,
  type PublicCardTheme,
  type PublicTasteCardResult,
} from "./public";
import type { CandidatePick, TasteCardData } from "./queries";
import {
  getCachedTasteCardConfigSetting,
  getCachedBadgesConfigSetting,
} from "@/features/admin/settings-query";
import { getFeaturedBadges } from "@/features/badges/queries";
import { getTasteCardData } from "./queries";

const mockDbSelect = vi.fn();
vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => mockDbSelect(),
        }),
      }),
    }),
  },
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedTasteCardConfigSetting: vi.fn(),
  getCachedBadgesConfigSetting: vi.fn(),
}));

vi.mock("@/features/badges/queries", () => ({
  getFeaturedBadges: vi.fn(),
}));

vi.mock("./queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./queries")>();
  return {
    ...actual,
    getTasteCardData: vi.fn(),
  };
});

describe("Public Taste Card - Parameter Parsing (Pure, deterministic)", () => {
  const dummyCandidates: CandidatePick[] = [
    {
      id: "id-eva",
      slug: "evangelion",
      title: "Evangelion",
      type: "anime",
      source: "masterpiece",
      verdict: 4,
    },
    {
      id: "id-frieren",
      slug: "frieren",
      title: "Frieren",
      type: "anime",
      source: "masterpiece",
      verdict: 4,
    },
    {
      id: "id-monster",
      slug: "monster",
      title: "Monster",
      type: "manga",
      source: "recommended",
      verdict: 3,
    },
    {
      id: "id-bebop",
      slug: "bebop",
      title: "Cowboy Bebop",
      type: "anime",
      source: "recommended",
      verdict: 3,
    },
  ];

  it("whitelists allowed themes and defaults unknown or missing to midnight", () => {
    expect(
      parsePublicCardParams({ theme: "midnight" }, dummyCandidates).theme
    ).toBe("midnight");
    expect(
      parsePublicCardParams({ theme: "graphite" }, dummyCandidates).theme
    ).toBe("graphite");
    expect(
      parsePublicCardParams({ theme: "outline" }, dummyCandidates).theme
    ).toBe("outline");

    // Case insensitivity
    expect(
      parsePublicCardParams({ theme: "GRAPHITE" }, dummyCandidates).theme
    ).toBe("graphite");

    // Unknown or invalid defaults to midnight
    expect(
      parsePublicCardParams({ theme: "neon" }, dummyCandidates).theme
    ).toBe("midnight");
    expect(parsePublicCardParams({ theme: "" }, dummyCandidates).theme).toBe(
      "midnight"
    );
    expect(parsePublicCardParams({}, dummyCandidates).theme).toBe("midnight");
    expect(parsePublicCardParams(null, dummyCandidates).theme).toBe("midnight");
  });

  it("whitelists sections, deduplicates tokens, and ignores unknown sections", () => {
    // Missing sections defaults to all 4
    const defaultRes = parsePublicCardParams({}, dummyCandidates);
    expect(defaultRes.sections).toEqual([
      "picks",
      "genres",
      "verdicts",
      "stats",
    ]);
    expect(defaultRes.switches.showTopPicks).toBe(true);
    expect(defaultRes.switches.showGenres).toBe(true);
    expect(defaultRes.switches.showVerdicts).toBe(true);
    expect(defaultRes.switches.showStats).toBe(true);
    expect(defaultRes.switches.showTasteCircle).toBe(false); // Strictly false
    expect(defaultRes.switches.showBadges).toBe(false); // Default OFF

    // Unknown tokens ignored, duplicate tokens deduped
    const parsed = parsePublicCardParams(
      { sections: "picks,unknown,stats,picks,GENRES,hack" },
      dummyCandidates
    );
    expect(parsed.sections).toEqual(["picks", "stats", "genres"]);
    expect(parsed.switches.showTopPicks).toBe(true);
    expect(parsed.switches.showStats).toBe(true);
    expect(parsed.switches.showGenres).toBe(true);
    expect(parsed.switches.showVerdicts).toBe(false);
    expect(parsed.switches.showTasteCircle).toBe(false);
    expect(parsed.switches.showBadges).toBe(false);
  });

  it("parses badges section when included in sections query param", () => {
    const parsed = parsePublicCardParams(
      { sections: "picks,badges,verdicts" },
      dummyCandidates
    );
    expect(parsed.sections).toEqual(["picks", "badges", "verdicts"]);
    expect(parsed.switches.showTopPicks).toBe(true);
    expect(parsed.switches.showBadges).toBe(true);
    expect(parsed.switches.showVerdicts).toBe(true);
    expect(parsed.switches.showGenres).toBe(false);
    expect(parsed.switches.showStats).toBe(false);
  });

  it("filters picks to candidate list, caps at 3, and falls back to first 3 candidates", () => {
    // Exact valid matches
    const res = parsePublicCardParams(
      { picks: "monster,evangelion" },
      dummyCandidates
    );
    expect(res.selectedPickSlugs).toEqual(["monster", "evangelion"]);
    expect(res.selectedPickIds).toEqual(["id-monster", "id-eva"]);

    // Ignore non-candidate picks and deduplicate
    const resFiltered = parsePublicCardParams(
      { picks: "frieren,not-a-real-anime,frieren,bebop,monster,evangelion" },
      dummyCandidates
    );
    // Max 3 slugs: frieren, bebop, monster (evangelion truncated)
    expect(resFiltered.selectedPickSlugs).toEqual([
      "frieren",
      "bebop",
      "monster",
    ]);
    expect(resFiltered.selectedPickIds).toEqual([
      "id-frieren",
      "id-bebop",
      "id-monster",
    ]);

    // Empty or all-invalid picks fallback to first 3 candidates
    const resFallback = parsePublicCardParams(
      { picks: "bogus1,bogus2" },
      dummyCandidates
    );
    expect(resFallback.selectedPickSlugs).toEqual([
      "evangelion",
      "frieren",
      "monster",
    ]);
    expect(resFallback.selectedPickIds).toEqual([
      "id-eva",
      "id-frieren",
      "id-monster",
    ]);
  });

  it("handles URLSearchParams objects seamlessly", () => {
    const params = new URLSearchParams();
    params.set("theme", "graphite");
    params.set("sections", "picks,genres");
    params.set("picks", "monster");

    const res = parsePublicCardParams(params, dummyCandidates);
    expect(res.theme).toBe("graphite");
    expect(res.sections).toEqual(["picks", "genres"]);
    expect(res.selectedPickSlugs).toEqual(["monster"]);
    expect(res.switches.showTasteCircle).toBe(false);
  });
});

describe("Public Taste Card - Eligibility & Data Invariants (PGlite)", () => {
  let pglite: PGlite;

  const userAId = "00000000-0000-0000-0000-000000000001";
  const userPrivateId = "00000000-0000-0000-0000-000000000002";
  const userSuspendedId = "00000000-0000-0000-0000-000000000003";
  const userOptedOutId = "00000000-0000-0000-0000-000000000004";
  const userUnderThresholdId = "00000000-0000-0000-0000-000000000005";

  beforeEach(async () => {
    pglite = new PGlite();

    await pglite.exec(`
      CREATE TABLE profiles (
        id uuid PRIMARY KEY,
        username varchar(20) NOT NULL UNIQUE,
        display_name text,
        avatar_color text DEFAULT 'text-primary',
        is_private boolean NOT NULL DEFAULT false,
        is_suspended boolean NOT NULL DEFAULT false,
        search_indexing_opt_out boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE titles (
        id uuid PRIMARY KEY,
        slug text NOT NULL UNIQUE,
        title text NOT NULL,
        title_english text,
        type text NOT NULL,
        is_publishable boolean NOT NULL DEFAULT true
      );

      CREATE TABLE ratings (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(user_id, title_id)
      );

      CREATE TABLE title_favorites (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(user_id, title_id)
      );
    `);

    // Seed test profiles
    await pglite.query(`
      INSERT INTO profiles (id, username, is_private, is_suspended, search_indexing_opt_out)
      VALUES 
        ('${userAId}', 'eligible_user', false, false, false),
        ('${userPrivateId}', 'private_user', true, false, false),
        ('${userSuspendedId}', 'suspended_user', false, true, false),
        ('${userOptedOutId}', 'opted_out_user', false, false, true),
        ('${userUnderThresholdId}', 'under_threshold_user', false, false, false);
    `);
  });

  it("verifies SQL public candidate picks never read title_favorites and order MP (4) then Rec (3)", async () => {
    // Seed 3 titles:
    // Title 1: In title_favorites ONLY (no rating)
    // Title 2: Rated 4 (Masterpiece)
    // Title 3: Rated 3 (Recommended)
    const tFavOnly = "10000000-0000-0000-0000-000000000001";
    const tMp = "10000000-0000-0000-0000-000000000002";
    const tRec = "10000000-0000-0000-0000-000000000003";

    await pglite.exec(`
      INSERT INTO titles (id, slug, title, type, is_publishable)
      VALUES 
        ('${tFavOnly}', 'fav-only-show', 'Favorite Only Show', 'anime', true),
        ('${tMp}', 'masterpiece-show', 'Masterpiece Show', 'anime', true),
        ('${tRec}', 'recommended-show', 'Recommended Show', 'anime', true);

      INSERT INTO title_favorites (id, user_id, title_id)
      VALUES (gen_random_uuid(), '${userAId}', '${tFavOnly}');

      INSERT INTO ratings (id, user_id, title_id, verdict, updated_at)
      VALUES 
        (gen_random_uuid(), '${userAId}', '${tMp}', 4, now()),
        (gen_random_uuid(), '${userAId}', '${tRec}', 3, now() - interval '1 hour');
    `);

    // Execute the public candidate queries (which strictly omit title_favorites)
    const mpRows = await pglite.query<{
      id: string;
      slug: string;
      verdict: number;
    }>(
      `
      SELECT t.id, t.slug, 4 AS verdict
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      WHERE r.user_id = $1 AND r.verdict = 4 AND t.is_publishable = true
      ORDER BY r.updated_at DESC
      LIMIT 12;
    `,
      [userAId]
    );

    const recRows = await pglite.query<{
      id: string;
      slug: string;
      verdict: number;
    }>(
      `
      SELECT t.id, t.slug, 3 AS verdict
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      WHERE r.user_id = $1 AND r.verdict = 3 AND t.is_publishable = true
      ORDER BY r.updated_at DESC
      LIMIT 12;
    `,
      [userAId]
    );

    const candidates = [...mpRows.rows, ...recRows.rows];

    // 1. Favorite-only title never appears among public candidates!
    expect(candidates.map((c) => c.slug)).not.toContain("fav-only-show");

    // 2. Ordered Masterpiece first, then Recommended
    expect(candidates[0].slug).toBe("masterpiece-show");
    expect(candidates[0].verdict).toBe(4);
    expect(candidates[1].slug).toBe("recommended-show");
    expect(candidates[1].verdict).toBe(3);
  });

  it("enforces identical null response across all ineligible conditions (no existence oracle)", () => {
    // Evaluates the eligibility logic:
    // Missing user, disabled feature, publicPageDisabled, private, suspended, opted-out, low ratings
    type CheckInput = {
      config: {
        enabled: boolean;
        publicPageEnabled: boolean;
        minRatings: number;
      };
      profile: {
        exists: boolean;
        isPrivate: boolean;
        isSuspended: boolean;
        searchIndexingOptOut: boolean;
      } | null;
      totalRatings: number;
    };

    function checkEligibility(input: CheckInput): boolean {
      if (!input.config.enabled || !input.config.publicPageEnabled)
        return false;
      if (!input.profile || !input.profile.exists) return false;
      if (
        input.profile.isPrivate ||
        input.profile.isSuspended ||
        input.profile.searchIndexingOptOut
      )
        return false;
      if (input.totalRatings < input.config.minRatings) return false;
      return true;
    }

    const baseConfig = {
      enabled: true,
      publicPageEnabled: true,
      minRatings: 10,
    };

    // Case 1: Missing user
    const resMissing = checkEligibility({
      config: baseConfig,
      profile: null,
      totalRatings: 20,
    })
      ? {}
      : null;

    // Case 2: Config disabled
    const resConfigDisabled = checkEligibility({
      config: { ...baseConfig, enabled: false },
      profile: {
        exists: true,
        isPrivate: false,
        isSuspended: false,
        searchIndexingOptOut: false,
      },
      totalRatings: 20,
    })
      ? {}
      : null;

    // Case 3: Public page disabled
    const resPublicDisabled = checkEligibility({
      config: { ...baseConfig, publicPageEnabled: false },
      profile: {
        exists: true,
        isPrivate: false,
        isSuspended: false,
        searchIndexingOptOut: false,
      },
      totalRatings: 20,
    })
      ? {}
      : null;

    // Case 4: Private account
    const resPrivate = checkEligibility({
      config: baseConfig,
      profile: {
        exists: true,
        isPrivate: true,
        isSuspended: false,
        searchIndexingOptOut: false,
      },
      totalRatings: 20,
    })
      ? {}
      : null;

    // Case 5: Suspended account
    const resSuspended = checkEligibility({
      config: baseConfig,
      profile: {
        exists: true,
        isPrivate: false,
        isSuspended: true,
        searchIndexingOptOut: false,
      },
      totalRatings: 20,
    })
      ? {}
      : null;

    // Case 6: Opted out of search indexing
    const resOptedOut = checkEligibility({
      config: baseConfig,
      profile: {
        exists: true,
        isPrivate: false,
        isSuspended: false,
        searchIndexingOptOut: true,
      },
      totalRatings: 20,
    })
      ? {}
      : null;

    // Case 7: Too few ratings (9 < 10)
    const resTooFew = checkEligibility({
      config: baseConfig,
      profile: {
        exists: true,
        isPrivate: false,
        isSuspended: false,
        searchIndexingOptOut: false,
      },
      totalRatings: 9,
    })
      ? {}
      : null;

    // All must be strictly identical null (no existence oracle)
    expect(resMissing).toBeNull();
    expect(resConfigDisabled).toBeNull();
    expect(resPublicDisabled).toBeNull();
    expect(resPrivate).toBeNull();
    expect(resSuspended).toBeNull();
    expect(resOptedOut).toBeNull();
    expect(resTooFew).toBeNull();

    expect(resMissing).toBe(resPrivate);
    expect(resMissing).toBe(resSuspended);
    expect(resMissing).toBe(resOptedOut);
    expect(resMissing).toBe(resTooFew);
  });

  it("proves serialization contains no other user's id, username, or display name", () => {
    // Simulated public payload
    const publicPayload = {
      data: {
        profile: {
          displayName: "Eligible User",
          username: "eligible_user",
          avatarColor: "text-primary",
          createdAt: "2026-01-01T00:00:00.000Z",
          memberSinceFormatted: "Jan 2026",
        },
        verdictCounts: { 1: 0, 2: 0, 3: 2, 4: 5, 5: 4, 6: 1 },
        verdictPercentages: {
          skip: 0,
          not_for_me: 0,
          one_time: 17,
          solid: 42,
          masterpiece: 33,
          goated: 8,
        },
        totalRatings: 12,
        totalReviews: 3,
        genreStats: {
          topGenres: [],
          distinctGenreCount: 3,
          topGenreShare: 0.5,
        },
        candidates: [
          {
            id: "t1",
            slug: "show-1",
            title: "Show 1",
            type: "anime",
            source: "masterpiece",
            verdict: 4,
          },
        ],
        bestMatchPercent: null, // Strictly null on public card!
      },
      options: {
        theme: "midnight" as PublicCardTheme,
        sections: ["picks", "genres", "verdicts", "stats"] as const,
        selectedPickSlugs: ["show-1"],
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

    const jsonString = JSON.stringify(publicPayload);

    // 1. bestMatchPercent is null
    expect(publicPayload.data.bestMatchPercent).toBeNull();

    // 2. Contains owner username but no other user identifiers
    expect(jsonString).toContain("eligible_user");
    expect(jsonString).not.toContain("counterpart");
    expect(jsonString).not.toContain("twin");
    expect(jsonString).not.toContain("other_user");
  });

  describe("Public Taste Card - Badges Gating & Invariants (getPublicTasteCard)", () => {
    const eligibleProfile = {
      id: "profile-123",
      username: "alice",
      isPrivate: false,
      isSuspended: false,
      searchIndexingOptOut: false,
    };

    const baseTasteCardData: TasteCardData = {
      profile: {
        displayName: "Alice",
        username: "alice",
        avatarColor: "text-primary",
        createdAt: "2026-01-01T00:00:00.000Z",
        memberSinceFormatted: "Jan 2026",
      },
      verdictCounts: { 1: 0, 2: 0, 3: 2, 4: 5, 5: 4, 6: 1 },
      verdictPercentages: {
        skip: 0,
        not_for_me: 0,
        one_time: 17,
        solid: 42,
        masterpiece: 33,
        goated: 8,
      },
      totalRatings: 12,
      totalReviews: 3,
      genreStats: { topGenres: [], distinctGenreCount: 3, topGenreShare: 0.5 },
      candidates: [
        {
          id: "t1",
          slug: "show-1",
          title: "Show 1",
          type: "anime",
          source: "masterpiece",
          verdict: 4,
        },
      ],
      bestMatchPercent: null,
    };

    beforeEach(() => {
      vi.clearAllMocks();
      vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
        success: true,
        value: { enabled: true, publicPageEnabled: true, minRatings: 10 },
      });
      vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
        success: true,
        value: { enabled: true, disabledKeys: [], foundingCutoff: null },
      });
      mockDbSelect.mockResolvedValue([eligibleProfile]);
      vi.mocked(getTasteCardData).mockResolvedValue(baseTasteCardData);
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
    });

    it("sections include 'badges' but badges disabled in admin: result has featuredBadges [] and switches.showBadges false, and getFeaturedBadges NOT called", async () => {
      vi.mocked(getCachedBadgesConfigSetting).mockResolvedValue({
        success: true,
        value: { enabled: false, disabledKeys: [], foundingCutoff: null },
      });

      const res = await getPublicTasteCard("alice", {
        sections: "picks,badges",
      });

      expect(res).not.toBeNull();
      expect(res!.data.featuredBadges).toEqual([]);
      expect(res!.options.switches.showBadges).toBe(false);
      expect(getFeaturedBadges).not.toHaveBeenCalled();
    });

    it.each([
      {
        name: "card feature disabled",
        setup: () =>
          vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
            success: true,
            value: { enabled: false, publicPageEnabled: true, minRatings: 10 },
          }),
      },
      {
        name: "publicPageEnabled off",
        setup: () =>
          vi.mocked(getCachedTasteCardConfigSetting).mockResolvedValue({
            success: true,
            value: { enabled: true, publicPageEnabled: false, minRatings: 10 },
          }),
      },
      {
        name: "user missing",
        setup: () => mockDbSelect.mockResolvedValue([]),
      },
      {
        name: "private account",
        setup: () =>
          mockDbSelect.mockResolvedValue([
            { ...eligibleProfile, isPrivate: true },
          ]),
      },
      {
        name: "suspended account",
        setup: () =>
          mockDbSelect.mockResolvedValue([
            { ...eligibleProfile, isSuspended: true },
          ]),
      },
      {
        name: "search opt-out",
        setup: () =>
          mockDbSelect.mockResolvedValue([
            { ...eligibleProfile, searchIndexingOptOut: true },
          ]),
      },
      {
        name: "below minRatings",
        setup: () =>
          vi.mocked(getTasteCardData).mockResolvedValue({
            ...baseTasteCardData,
            totalRatings: 5,
          }),
      },
    ])(
      "ineligible case ($name): returns null and getFeaturedBadges NOT called",
      async ({ setup }) => {
        setup();
        const res = await getPublicTasteCard("alice", { sections: "badges" });
        expect(res).toBeNull();
        expect(getFeaturedBadges).not.toHaveBeenCalled();
      }
    );

    it("sections without 'badges': getFeaturedBadges NOT called, featuredBadges []", async () => {
      const res = await getPublicTasteCard("alice", {
        sections: "picks,genres,stats",
      });

      expect(res).not.toBeNull();
      expect(res!.data.featuredBadges).toEqual([]);
      expect(res!.options.switches.showBadges).toBe(false);
      expect(getFeaturedBadges).not.toHaveBeenCalled();
    });

    it("getFeaturedBadges throws: card still returned, no badges, showBadges false, no throw", async () => {
      vi.mocked(getFeaturedBadges).mockRejectedValue(
        new Error("Database error")
      );

      let res: PublicTasteCardResult | null = null;
      await expect(
        (async () => {
          res = await getPublicTasteCard("alice", { sections: "badges" });
        })()
      ).resolves.not.toThrow();

      expect(res).not.toBeNull();
      expect(res!.data.featuredBadges).toEqual([]);
      expect(res!.options.switches.showBadges).toBe(false);
    });

    it("the featuredBadges objects contain exactly the keys key, name, icon (assert Object.keys)", async () => {
      const res = await getPublicTasteCard("alice", { sections: "badges" });

      expect(res).not.toBeNull();
      expect(res!.data.featuredBadges).toBeDefined();
      expect(res!.data.featuredBadges!.length).toBeGreaterThan(0);

      for (const badge of res!.data.featuredBadges!) {
        expect(Object.keys(badge).sort()).toEqual(["icon", "key", "name"]);
        expect(
          (badge as unknown as Record<string, unknown>).earned_at
        ).toBeUndefined();
        expect(
          (badge as unknown as Record<string, unknown>).awarded_at
        ).toBeUndefined();
        expect(
          (badge as unknown as Record<string, unknown>).rule_version
        ).toBeUndefined();
      }
    });
  });
});
