import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ProfileClientView } from "@/app/u/[username]/profile-client";
import { getUserProfileData } from "./queries";
import { db } from "@/db";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/u/testuser",
}));

vi.mock("@/hooks/use-require-auth", () => ({
  useRequireAuth: () => ({
    requireAuth: (fn: () => void) => fn(),
  }),
}));

vi.mock("@/db", () => {
  return {
    db: {
      select: vi.fn(),
    },
  };
});

describe("Profile Completed Counts and Honest Labels", () => {
  describe("Query Counts Logic via getProfileByUsername", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("counts only entries with status 'completed' per media type and counts novels", async () => {
      const mockDbProfile = {
        id: "target-user-id",
        username: "testuser",
        displayName: "Test User",
        avatarColor: "text-primary",
        bio: "Bio",
        createdAt: new Date("2024-01-01T00:00:00Z"),
        isPrivate: false,
        role: "user",
        isSuspended: false,
        searchIndexingOptOut: false,
      };

      const libraryRowsMock = [
        // Anime
        {
          entry: { status: "completed", progress: null, updatedAt: new Date() },
          title: {
            id: "a1",
            type: "anime",
            title: "Anime 1",
            slug: "a1",
            isPublishable: true,
          },
        },
        {
          entry: { status: "watching", progress: null, updatedAt: new Date() },
          title: {
            id: "a2",
            type: "anime",
            title: "Anime 2",
            slug: "a2",
            isPublishable: true,
          },
        },
        {
          entry: { status: "plan_to", progress: null, updatedAt: new Date() },
          title: {
            id: "a3",
            type: "anime",
            title: "Anime 3",
            slug: "a3",
            isPublishable: true,
          },
        },
        {
          entry: { status: "dropped", progress: null, updatedAt: new Date() },
          title: {
            id: "a4",
            type: "anime",
            title: "Anime 4",
            slug: "a4",
            isPublishable: true,
          },
        },
        {
          entry: { status: "on_hold", progress: null, updatedAt: new Date() },
          title: {
            id: "a5",
            type: "anime",
            title: "Anime 5",
            slug: "a5",
            isPublishable: true,
          },
        },
        // Manga
        {
          entry: { status: "completed", progress: null, updatedAt: new Date() },
          title: {
            id: "m1",
            type: "manga",
            title: "Manga 1",
            slug: "m1",
            isPublishable: true,
          },
        },
        {
          entry: { status: "reading", progress: null, updatedAt: new Date() },
          title: {
            id: "m2",
            type: "manga",
            title: "Manga 2",
            slug: "m2",
            isPublishable: true,
          },
        },
        {
          entry: { status: "plan_to", progress: null, updatedAt: new Date() },
          title: {
            id: "m3",
            type: "manga",
            title: "Manga 3",
            slug: "m3",
            isPublishable: true,
          },
        },
        // Manhwa
        {
          entry: { status: "completed", progress: null, updatedAt: new Date() },
          title: {
            id: "mw1",
            type: "manhwa",
            title: "Manhwa 1",
            slug: "mw1",
            isPublishable: true,
          },
        },
        {
          entry: { status: "dropped", progress: null, updatedAt: new Date() },
          title: {
            id: "mw2",
            type: "manhwa",
            title: "Manhwa 2",
            slug: "mw2",
            isPublishable: true,
          },
        },
        // Novel (using the schema enum value "novel")
        {
          entry: { status: "completed", progress: null, updatedAt: new Date() },
          title: {
            id: "n1",
            type: "novel",
            title: "Novel 1",
            slug: "n1",
            isPublishable: true,
          },
        },
        {
          entry: { status: "completed", progress: null, updatedAt: new Date() },
          title: {
            id: "n2",
            type: "novel",
            title: "Novel 2",
            slug: "n2",
            isPublishable: true,
          },
        },
        {
          entry: { status: "reading", progress: null, updatedAt: new Date() },
          title: {
            id: "n3",
            type: "novel",
            title: "Novel 3",
            slug: "n3",
            isPublishable: true,
          },
        },
        {
          entry: { status: "on_hold", progress: null, updatedAt: new Date() },
          title: {
            id: "n4",
            type: "novel",
            title: "Novel 4",
            slug: "n4",
            isPublishable: true,
          },
        },
      ];

      let selectCallCount = 0;
      vi.mocked(db.select).mockImplementation(((
        args?: Record<string, unknown>
      ) => {
        selectCallCount++;
        const currentCall = selectCallCount;
        const chain = {
          from: vi.fn().mockReturnThis(),
          innerJoin: vi.fn().mockReturnThis(),
          leftJoin: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          groupBy: vi.fn().mockReturnThis(),
          orderBy: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          then: (fn: (val: unknown) => unknown) => {
            if (currentCall === 1) {
              return Promise.resolve([mockDbProfile]).then(fn);
            }
            if (args && args.entry && args.title) {
              // This is specifically the libraryRows query!
              return Promise.resolve(libraryRowsMock).then(fn);
            }
            if (args && args.count) {
              return Promise.resolve([{ count: 0 }]).then(fn);
            }
            return Promise.resolve([]).then(fn);
          },
        };

        return chain as unknown as ReturnType<typeof db.select>;
      }) as unknown as typeof db.select);

      const result = await getUserProfileData("testuser");

      expect(result).not.toBeNull();
      expect(result.profile).not.toBeNull();
      const stats = result.profile!.stats;

      // Exactly 1 completed anime (watching, plan_to, dropped, on_hold excluded)
      expect(stats.animeWatched).toBe(1);
      // Exactly 1 completed manga (reading, plan_to excluded)
      expect(stats.mangaRead).toBe(1);
      // Exactly 1 completed manhwa (dropped excluded)
      expect(stats.manhwaRead).toBe(1);
      // Exactly 2 completed novels (reading, on_hold excluded)
      expect(stats.novelCompleted).toBe(2);
    });
  });

  describe("Profile Component UI Honest Labels and 360px Layout", () => {
    const mockProfile = {
      id: "u-1",
      username: "curator",
      displayName: "Curator",
      initials: "C",
      color: "text-accent-fg",
      bio: "Curator bio",
      joinedDate: "Joined Jan 2025",
      isPrivate: false,
      role: "user",
      isSuspended: false,
      searchIndexingOptOut: false,
      stats: {
        animeWatched: 42,
        mangaRead: 19,
        manhwaRead: 7,
        novelCompleted: 11,
        totalReviews: 25,
        meanScore: 8.7,
      },
      verdictCounts: { 1: 2, 2: 1, 3: 4, 4: 15, 5: 15, 6: 5 },
      favorites: [],
      libraryItems: [],
      recentReviews: [],
    };

    const defaultProps = {
      profile: mockProfile,
      isOwner: false,
      isPrivateRestricted: false,
      isBlockedRestricted: false,
      isSuspendedRestricted: false,
      currentUserId: "visitor-1",
      followCounts: { followersCount: 10, followingCount: 5 },
      initialIsFollowing: false,
      initialIsPending: false,
      followersList: [],
      followingList: [],
      pendingRequests: [],
      collections: [],
    };

    it("renders the 4 honest completed labels: 'Anime completed', 'Manga completed', 'Manhwa completed', 'Novels completed'", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView {...defaultProps} />
      );

      // Honest labels
      expect(html).toContain("Anime completed");
      expect(html).toContain("Manga completed");
      expect(html).toContain("Manhwa completed");
      expect(html).toContain("Novels completed");

      // Old labels must NOT be present
      expect(html).not.toContain("Anime Watched");
      expect(html).not.toContain("Manga Read");
      expect(html).not.toContain("Manhwa Read");

      // Formatted numbers rendered
      expect(html).toContain("42");
      expect(html).toContain("19");
      expect(html).toContain("7");
      expect(html).toContain("11");
    });

    it("uses a responsive 2x2 grid on mobile (grid-cols-2) and 4 across on wider screens (sm:grid-cols-4)", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView {...defaultProps} />
      );

      // Grid container classes for 360px 2x2 layout and 4 across on sm+
      expect(html).toContain(
        "grid grid-cols-2 gap-2.5 border-t pt-6 sm:grid-cols-4"
      );
    });

    it("does not render the stats bar when profile is private or blocked restricted", () => {
      const privateHtml = renderToStaticMarkup(
        <ProfileClientView {...defaultProps} isPrivateRestricted={true} />
      );
      expect(privateHtml).not.toContain("Anime completed");
      expect(privateHtml).not.toContain("Novels completed");

      const blockedHtml = renderToStaticMarkup(
        <ProfileClientView {...defaultProps} isBlockedRestricted={true} />
      );
      expect(blockedHtml).not.toContain("Anime completed");
      expect(blockedHtml).not.toContain("Novels completed");
    });
  });
});
