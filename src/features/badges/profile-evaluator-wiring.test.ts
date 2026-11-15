import { describe, it, expect, vi, beforeEach } from "vitest";
import ProfilePage from "@/app/u/[username]/page";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  getUserProfileData,
  canViewFullSuspendedProfile,
} from "@/features/profile";
import { evaluateBadgesForUser } from "@/features/badges/evaluate";
import { getFeaturedBadges } from "@/features/badges/queries";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/u/testuser",
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/features/profile", () => ({
  getUserProfileData: vi.fn(),
  canViewFullSuspendedProfile: vi.fn(),
}));

vi.mock("@/features/badges/evaluate", () => ({
  evaluateBadgesForUser: vi.fn(),
}));

vi.mock("@/features/badges/queries", () => ({
  getFeaturedBadges: vi.fn(),
}));

vi.mock("@/features/follows/queries", () => ({
  getFollowCounts: vi
    .fn()
    .mockResolvedValue({ followersCount: 0, followingCount: 0 }),
  getFollowRelationship: vi
    .fn()
    .mockResolvedValue({ isFollowing: false, isPending: false }),
  getFollowersList: vi.fn().mockResolvedValue([]),
  getFollowingList: vi.fn().mockResolvedValue([]),
  getPendingFollowRequests: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/features/collections/queries", () => ({
  getUserCollections: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/features/taste/compare", () => ({
  getTasteMatchChip: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedSeoIndexingSetting: vi.fn().mockResolvedValue({
    success: true,
    value: { enabled: true },
  }),
}));

vi.mock("@/features/seo/rules", () => ({
  getSiteUrl: vi.fn(() => "https://kanon.example.com"),
  isMasterIndexingAllowed: vi.fn(() => true),
  buildSeoMetadata: vi.fn(() => ({})),
  isProfileIndexable: vi.fn(() => true),
  sanitizeSeoDescription: vi.fn((bio: string) => bio),
}));

describe("Profile Page Evaluator Wiring & Badge Privacy Gate", () => {
  const baseProfile = {
    id: "profile-owner-id",
    username: "alice",
    displayName: "Alice",
    initials: "A",
    color: "text-accent-fg",
    bio: "Alice's bio",
    joinedDate: "Joined Jan 2026",
    isPrivate: false,
    role: "user",
    isSuspended: false,
    searchIndexingOptOut: false,
    stats: {
      animeWatched: 5,
      mangaRead: 3,
      manhwaRead: 1,
      novelCompleted: 0,
      totalReviews: 2,
      meanScore: 8.0,
    },
    verdictCounts: { 1: 0, 2: 1, 3: 1, 4: 1 },
    favorites: [],
    libraryItems: [],
    recentReviews: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(canViewFullSuspendedProfile).mockReturnValue(true);
    vi.mocked(getFeaturedBadges).mockResolvedValue([]);
  });

  it("invokes evaluateBadgesForUser when viewer is the profile owner", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "profile-owner-id" },
      profile: { id: "profile-owner-id", username: "alice", role: "user" },
    } as unknown as never);

    vi.mocked(getUserProfileData).mockResolvedValue({
      profile: baseProfile,
      isOwner: true,
      isPrivateRestricted: false,
      isBlockedRestricted: false,
      isBlockedByMe: false,
      isBlockedByThem: false,
    } as unknown as never);

    await ProfilePage({ params: Promise.resolve({ username: "alice" }) });

    expect(evaluateBadgesForUser).toHaveBeenCalledTimes(1);
    expect(evaluateBadgesForUser).toHaveBeenCalledWith("profile-owner-id");
    expect(getFeaturedBadges).toHaveBeenCalledWith("profile-owner-id");
  });

  it("does NOT invoke evaluateBadgesForUser when viewer is a non-owner visitor", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "visitor-id" },
      profile: { id: "visitor-id", username: "bob", role: "user" },
    } as unknown as never);

    vi.mocked(getUserProfileData).mockResolvedValue({
      profile: baseProfile,
      isOwner: false,
      isPrivateRestricted: false,
      isBlockedRestricted: false,
      isBlockedByMe: false,
      isBlockedByThem: false,
    } as unknown as never);

    await ProfilePage({ params: Promise.resolve({ username: "alice" }) });

    expect(evaluateBadgesForUser).not.toHaveBeenCalled();
    expect(getFeaturedBadges).toHaveBeenCalledWith("profile-owner-id");
  });

  it("does NOT invoke evaluateBadgesForUser when viewer is an unauthenticated guest", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    vi.mocked(getUserProfileData).mockResolvedValue({
      profile: baseProfile,
      isOwner: false,
      isPrivateRestricted: false,
      isBlockedRestricted: false,
      isBlockedByMe: false,
      isBlockedByThem: false,
    } as unknown as never);

    await ProfilePage({ params: Promise.resolve({ username: "alice" }) });

    expect(evaluateBadgesForUser).not.toHaveBeenCalled();
    expect(getFeaturedBadges).toHaveBeenCalledWith("profile-owner-id");
  });

  it("does NOT call getFeaturedBadges when profile is private and viewer is restricted", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "visitor-id" },
      profile: { id: "visitor-id", username: "bob", role: "user" },
    } as unknown as never);

    vi.mocked(getUserProfileData).mockResolvedValue({
      profile: { ...baseProfile, isPrivate: true },
      isOwner: false,
      isPrivateRestricted: true,
      isBlockedRestricted: false,
      isBlockedByMe: false,
      isBlockedByThem: false,
    } as unknown as never);

    await ProfilePage({ params: Promise.resolve({ username: "alice" }) });

    expect(evaluateBadgesForUser).not.toHaveBeenCalled();
    expect(getFeaturedBadges).not.toHaveBeenCalled();
  });

  it("handles evaluator errors gracefully without crashing profile page render", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      user: { id: "profile-owner-id" },
      profile: { id: "profile-owner-id", username: "alice", role: "user" },
    } as unknown as never);

    vi.mocked(getUserProfileData).mockResolvedValue({
      profile: baseProfile,
      isOwner: true,
      isPrivateRestricted: false,
      isBlockedRestricted: false,
      isBlockedByMe: false,
      isBlockedByThem: false,
    } as unknown as never);

    vi.mocked(evaluateBadgesForUser).mockRejectedValue(new Error("DB busy"));

    // Should complete cleanly without throwing
    const result = await ProfilePage({
      params: Promise.resolve({ username: "alice" }),
    });
    expect(result).toBeDefined();
  });
});
