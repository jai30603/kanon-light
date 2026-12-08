import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ProfileClientView } from "@/app/u/[username]/profile-client";

// MOCK-ONLY TESTS FOR TASTE MATCH CHIP ON PROFILES & INELIGIBILITY GATING

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/u/test",
}));

vi.mock("@/hooks/use-require-auth", () => ({
  useRequireAuth: () => ({
    requireAuth: (fn: () => void) => fn(),
  }),
}));

vi.mock("@/features/taste/compare", () => ({
  getTasteMatchChip: vi.fn(),
}));

describe("Profile Taste Match Chip & Ineligibility Gating", () => {
  const mockTargetProfile = {
    id: "target-456",
    username: "otaku_king",
    displayName: "Otaku King",
    initials: "OK",
    color: "text-primary",
    bio: "Anime fan",
    joinedDate: "Joined October 2026",
    isPrivate: false,
    role: "user",
    isSuspended: false,
    searchIndexingOptOut: false,
    stats: {
      animeWatched: 10,
      mangaRead: 5,
      manhwaRead: 2,
      totalReviews: 3,
      meanScore: 8.5,
    },
    verdictCounts: { 1: 1, 2: 0, 3: 2, 4: 4, 5: 4, 6: 1 },
    favorites: [],
    libraryItems: [],
    recentReviews: [],
  };

  const defaultProps = {
    profile: mockTargetProfile,
    isOwner: false,
    isPrivateRestricted: false,
    isBlockedRestricted: false,
    isSuspendedRestricted: false,
    currentUserId: "viewer-123",
    followCounts: { followersCount: 10, followingCount: 5 },
    initialIsFollowing: false,
    initialIsPending: false,
    followersList: [],
    followingList: [],
    pendingRequests: [],
    collections: [],
  };

  it("renders chip with 'N% taste match' linking to /taste/compare/[username] when eligible and shared >= minShared", () => {
    const html = renderToStaticMarkup(
      <ProfileClientView {...defaultProps} tasteMatchPercent={85} />
    );

    expect(html).toContain("85% taste match");
    expect(html).not.toContain("Taste twin");
    expect(html).toContain('href="/taste/compare/otaku_king"');
  });

  it("renders 'Taste twin' pill on the match chip when isTasteTwin is true", () => {
    const html = renderToStaticMarkup(
      <ProfileClientView
        {...defaultProps}
        tasteMatchPercent={88}
        isTasteTwin={true}
      />
    );

    expect(html).toContain("88% taste match");
    expect(html).toContain("Taste twin");
    expect(html).toContain('href="/taste/compare/otaku_king"');
  });

  describe("Chip hidden (zero visible DOM difference) for each ineligible case", () => {
    it("hides chip when tasteMatchPercent is null (e.g. not enough shared or ineligible)", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView {...defaultProps} tasteMatchPercent={null} />
      );

      expect(html).not.toContain("taste match");
      expect(html).not.toContain("/taste/compare/");
    });

    it("hides chip for guest viewers (currentUserId is null)", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          currentUserId={null}
          tasteMatchPercent={null}
        />
      );

      expect(html).not.toContain("taste match");
      expect(html).not.toContain("/taste/compare/");
    });

    it("hides chip when viewing own profile (isOwner is true)", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isOwner={true}
          tasteMatchPercent={null}
        />
      );

      expect(html).not.toContain("taste match");
      expect(html).not.toContain("/taste/compare/");
    });

    it("hides chip when target is private and restricted", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isPrivateRestricted={true}
          tasteMatchPercent={null}
        />
      );

      expect(html).not.toContain("taste match");
      expect(html).not.toContain("/taste/compare/");
    });

    it("hides chip when target is blocked (isBlockedRestricted is true)", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          isBlockedRestricted={true}
          tasteMatchPercent={null}
        />
      );

      expect(html).not.toContain("taste match");
      expect(html).not.toContain("/taste/compare/");
    });

    it("hides chip when target is suspended", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView
          {...defaultProps}
          profile={{ ...mockTargetProfile, isSuspended: true }}
          isSuspendedRestricted={true}
          tasteMatchPercent={null}
        />
      );

      expect(html).not.toContain("taste match");
      expect(html).not.toContain("/taste/compare/");
    });
  });

  describe("Zero nested links check", () => {
    it("renders profile header with match chip without any nested <a> or <button>", () => {
      const html = renderToStaticMarkup(
        <ProfileClientView {...defaultProps} tasteMatchPercent={85} />
      );

      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<a\b/i);
      expect(html).not.toMatch(/<button\b[^>]*>(?:(?!<\/button>).)*<a\b/i);
      expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<button\b/i);
    });
  });
});
