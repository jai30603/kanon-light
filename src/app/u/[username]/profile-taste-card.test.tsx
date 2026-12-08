import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ProfileClientView } from "./profile-client";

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

describe("Profile Taste Card Entry Point", () => {
  const mockProfile = {
    id: "user-123",
    username: "alice",
    displayName: "Alice",
    initials: "A",
    color: "text-primary",
    bio: "Anime fan",
    joinedDate: "Joined Jan 2026",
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
    profile: mockProfile,
    isPrivateRestricted: false,
    isBlockedRestricted: false,
    isSuspendedRestricted: false,
    currentUserId: "user-123",
    followCounts: { followersCount: 10, followingCount: 5 },
    initialIsFollowing: false,
    initialIsPending: false,
    followersList: [],
    followingList: [],
    pendingRequests: [],
    collections: [],
  };

  it("renders 'My Taste Card' link pointing to /card when viewer is the owner (isOwner=true)", () => {
    const html = renderToStaticMarkup(
      <ProfileClientView {...defaultProps} isOwner={true} />
    );

    expect(html).toContain('data-testid="profile-taste-card-link"');
    expect(html).toContain('href="/card"');
    expect(html).toContain("My Taste Card");
  });

  it("never renders 'My Taste Card' link when viewer is NOT the owner (isOwner=false)", () => {
    const html = renderToStaticMarkup(
      <ProfileClientView
        {...defaultProps}
        isOwner={false}
        currentUserId="other-user"
      />
    );

    expect(html).not.toContain('data-testid="profile-taste-card-link"');
    expect(html).not.toContain('href="/card"');
    expect(html).not.toContain("My Taste Card");
  });
});
