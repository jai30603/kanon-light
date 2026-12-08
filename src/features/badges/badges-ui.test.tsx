import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ProfileClientView } from "@/app/u/[username]/profile-client";
import {
  BadgesClientView,
  type BadgeItemView,
} from "@/app/badges/badges-client";
import type { UserBadgeView } from "@/features/badges/queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/u/testuser",
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("@/hooks/use-require-auth", () => ({
  useRequireAuth: () => ({
    requireAuth: (fn: () => void) => fn(),
  }),
}));

describe("Badges UI & Showcase Component Tests", () => {
  const mockProfile = {
    id: "user-1",
    username: "testuser",
    displayName: "Test User",
    initials: "TU",
    color: "text-accent-fg",
    bio: "Bio here",
    joinedDate: "Joined Jan 2026",
    isPrivate: false,
    role: "user",
    isSuspended: false,
    searchIndexingOptOut: false,
    stats: {
      animeWatched: 10,
      mangaRead: 5,
      manhwaRead: 2,
      novelCompleted: 1,
      totalReviews: 3,
      meanScore: 8.5,
    },
    verdictCounts: { 1: 1, 2: 0, 3: 2, 4: 4, 5: 4, 6: 1 },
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

  const sampleFeaturedBadges: UserBadgeView[] = [
    {
      key: "first_verdict",
      name: "First Verdict",
      description: "Rated your first anime, manga, or novel.",
      icon: "Star",
      category: "ratings",
      earnedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago (recent)
      featuredPosition: 1,
    },
    {
      key: "first_review",
      name: "First Review",
      description: "Wrote your first review of 120+ characters.",
      icon: "Award",
      category: "reviews",
      earnedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago (older)
      featuredPosition: 2,
    },
    {
      key: "founding_member",
      name: "Founding Member",
      description: "Joined Kanon Light in its early days.",
      icon: "Crown",
      category: "founding",
      earnedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
      featuredPosition: 3,
    },
    {
      key: "collection_starter",
      name: "Collection Starter",
      description: "Curated a public collection with 5+ titles.",
      icon: "Sparkles",
      category: "catalog",
      earnedAt: new Date(),
      featuredPosition: null, // 4th badge (should not render in 3-badge showcase)
    },
  ];

  describe("Profile Showcase", () => {
    it("renders max 3 badges with icon and name", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          featuredBadges={sampleFeaturedBadges}
        />
      );

      expect(html).toContain('data-testid="featured-badges-showcase"');
      expect(html).toContain("First Verdict");
      expect(html).toContain("First Review");
      expect(html).toContain("Founding Member");
      // 4th badge must NOT be rendered in showcase
      expect(html).not.toContain("Collection Starter");
    });

    it("renders 'New' tag for owner when badge earned <= 7 days ago", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isOwner={true}
          featuredBadges={sampleFeaturedBadges}
        />
      );

      // Owner sees "New" tag for the badge earned 2 days ago
      expect(html).toContain('data-testid="new-badge-tag"');
      expect(html).toContain("New");
    });

    it("does NOT render 'New' tag for non-owners even if earned <= 7 days ago", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isOwner={false}
          featuredBadges={sampleFeaturedBadges}
        />
      );

      expect(html).not.toContain('data-testid="new-badge-tag"');
    });

    it("renders 'Manage badges' link to /badges for owner", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isOwner={true}
          featuredBadges={sampleFeaturedBadges}
        />
      );

      expect(html).toContain("Manage badges");
      expect(html).toContain('href="/badges"');
    });

    it("hides 'Manage badges' link for non-owners", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isOwner={false}
          featuredBadges={sampleFeaturedBadges}
        />
      );

      expect(html).not.toContain("Manage badges");
      expect(html).not.toContain('href="/badges"');
    });

    it("hides showcase when isPrivateRestricted is true (non-follower viewing private profile)", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isOwner={false}
          isPrivateRestricted={true}
          featuredBadges={sampleFeaturedBadges}
        />
      );

      expect(html).not.toContain('data-testid="featured-badges-showcase"');
      expect(html).not.toContain("First Verdict");
    });

    it("shows showcase when isOwner is true on private profile", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isOwner={true}
          isPrivateRestricted={false}
          featuredBadges={sampleFeaturedBadges}
        />
      );

      expect(html).toContain('data-testid="featured-badges-showcase"');
      expect(html).toContain("First Verdict");
    });

    it("hides showcase when isBlockedRestricted or isSuspendedRestricted is true", () => {
      const blockedHtml = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isBlockedRestricted={true}
          featuredBadges={sampleFeaturedBadges}
        />
      );
      expect(blockedHtml).not.toContain(
        'data-testid="featured-badges-showcase"'
      );

      const suspendedHtml = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isSuspendedRestricted={true}
          featuredBadges={sampleFeaturedBadges}
        />
      );
      expect(suspendedHtml).not.toContain(
        'data-testid="featured-badges-showcase"'
      );
    });

    it("hides showcase when featuredBadges is empty or undefined", () => {
      const emptyHtml = renderToStaticMarkup(
        <ProfileClientView {...defaultProps} featuredBadges={[]} />
      );
      expect(emptyHtml).not.toContain('data-testid="featured-badges-showcase"');

      const undefHtml = renderToStaticMarkup(
        <ProfileClientView {...defaultProps} featuredBadges={undefined} />
      );
      expect(undefHtml).not.toContain('data-testid="featured-badges-showcase"');
    });
  });

  describe("Badges Client View (/badges)", () => {
    const badgesMock: BadgeItemView[] = [
      {
        key: "first_verdict",
        name: "First Verdict",
        description: "Rated your first title.",
        icon: "Star",
        category: "ratings",
        ruleVersion: 1,
        isEarned: true,
        earnedAt: new Date("2026-01-01T00:00:00Z"),
        featuredPosition: 1,
      },
      {
        key: "first_review",
        name: "First Review",
        description: "Wrote your first review of 120+ characters.",
        icon: "Award",
        category: "reviews",
        ruleVersion: 1,
        isEarned: true,
        earnedAt: new Date("2026-01-02T00:00:00Z"),
        featuredPosition: null,
      },
      {
        key: "reviewer",
        name: "Reviewer",
        description: "Wrote 10 reviews of 120+ characters.",
        icon: "Medal",
        category: "reviews",
        ruleVersion: 1,
        isEarned: false,
        earnedAt: null,
        featuredPosition: null,
      },
    ];

    it("renders earned badges and locked milestones sections", () => {
      const html = renderToStaticMarkup(
        <BadgesClientView
          badges={badgesMock}
          initialFeaturedKeys={["first_verdict"]}
          username="testuser"
        />
      );

      expect(html).toContain("Earned Badges (2)");
      expect(html).toContain("Locked Milestones (1)");
      expect(html).toContain("First Verdict");
      expect(html).toContain("First Review");
      expect(html).toContain("Reviewer");
      expect(html).toContain("Featured on Profile (1/3)");
      expect(html).toContain("Slot 2 Empty");
      expect(html).toContain("Slot 3 Empty");
    });
  });
});
