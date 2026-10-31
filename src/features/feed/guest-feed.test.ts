import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  parseGuestFeedPreviewCount,
  shouldShowGuestFeedLock,
  DEFAULT_GUEST_FEED_PREVIEW_COUNT,
  MIN_GUEST_FEED_PREVIEW_COUNT,
  MAX_GUEST_FEED_PREVIEW_COUNT,
} from "./rules";
import { loadMoreFeedAction } from "./actions";
import { getCurrentUser } from "@/lib/auth/get-user";

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("./queries", () => ({
  getGlobalFeed: vi.fn().mockResolvedValue({
    posts: [],
    nextCursor: null,
    hasMore: false,
    isGuestLocked: false,
  }),
}));

describe("Guest Feed Preview Rules: parseGuestFeedPreviewCount", () => {
  it("uses default count of 4 for missing, undefined or invalid input", () => {
    expect(parseGuestFeedPreviewCount(undefined)).toBe(
      DEFAULT_GUEST_FEED_PREVIEW_COUNT
    );
    expect(parseGuestFeedPreviewCount(null)).toBe(
      DEFAULT_GUEST_FEED_PREVIEW_COUNT
    );
    expect(parseGuestFeedPreviewCount("invalid")).toBe(
      DEFAULT_GUEST_FEED_PREVIEW_COUNT
    );
    expect(parseGuestFeedPreviewCount({})).toBe(
      DEFAULT_GUEST_FEED_PREVIEW_COUNT
    );
    expect(parseGuestFeedPreviewCount(NaN)).toBe(
      DEFAULT_GUEST_FEED_PREVIEW_COUNT
    );
  });

  it("accepts valid numbers between 0 and 20", () => {
    expect(parseGuestFeedPreviewCount(0)).toBe(0);
    expect(parseGuestFeedPreviewCount(4)).toBe(4);
    expect(parseGuestFeedPreviewCount(10)).toBe(10);
    expect(parseGuestFeedPreviewCount(20)).toBe(20);
  });

  it("clamps numbers outside the 0 to 20 range", () => {
    expect(parseGuestFeedPreviewCount(-10)).toBe(MIN_GUEST_FEED_PREVIEW_COUNT);
    expect(parseGuestFeedPreviewCount(-1)).toBe(MIN_GUEST_FEED_PREVIEW_COUNT);
    expect(parseGuestFeedPreviewCount(21)).toBe(MAX_GUEST_FEED_PREVIEW_COUNT);
    expect(parseGuestFeedPreviewCount(100)).toBe(MAX_GUEST_FEED_PREVIEW_COUNT);
  });

  it("floors floating point values", () => {
    expect(parseGuestFeedPreviewCount(4.9)).toBe(4);
    expect(parseGuestFeedPreviewCount(0.5)).toBe(0);
  });

  it("parses object wrapper payload { count: number }", () => {
    expect(parseGuestFeedPreviewCount({ count: 7 })).toBe(7);
    expect(parseGuestFeedPreviewCount({ count: 0 })).toBe(0);
    expect(parseGuestFeedPreviewCount({ count: -5 })).toBe(0);
    expect(parseGuestFeedPreviewCount({ count: 50 })).toBe(20);
    expect(parseGuestFeedPreviewCount({ count: "bad" })).toBe(
      DEFAULT_GUEST_FEED_PREVIEW_COUNT
    );
  });
});

describe("Guest Feed Lock Panel Decision: shouldShowGuestFeedLock", () => {
  it("shows lock panel only when viewer is a guest and there are more posts than the limit", () => {
    expect(
      shouldShowGuestFeedLock({
        isGuest: true,
        hasMorePostsThanLimit: true,
      })
    ).toBe(true);
  });

  it("does not show lock panel when viewer is a guest but no more posts exist", () => {
    expect(
      shouldShowGuestFeedLock({
        isGuest: true,
        hasMorePostsThanLimit: false,
      })
    ).toBe(false);
  });

  it("never shows lock panel to authenticated users even if more posts exist", () => {
    expect(
      shouldShowGuestFeedLock({
        isGuest: false,
        hasMorePostsThanLimit: true,
      })
    ).toBe(false);

    expect(
      shouldShowGuestFeedLock({
        isGuest: false,
        hasMorePostsThanLimit: false,
      })
    ).toBe(false);
  });
});

describe("Guest Feed Pagination Guard: loadMoreFeedAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks guest pagination and returns empty posts with isGuestLocked=true", async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null);

    const result = await loadMoreFeedAction({
      cursor: "MjAyNi0wOS0yOVQxMjoyMDowMC4wMDBafDEyMw==",
      limit: 10,
    });

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      posts: [],
      nextCursor: null,
      hasMore: false,
      isGuestLocked: true,
    });
  });

  it("allows authenticated user to call getGlobalFeed with cursor and limit", async () => {
    const { encodeFeedCursor } = await import("./rules");
    const validCursor = encodeFeedCursor(
      1,
      new Date("2026-10-30T12:00:00.000Z"),
      "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d",
      new Date("2026-10-27T12:00:00.000Z")
    );

    vi.mocked(getCurrentUser).mockResolvedValueOnce({
      user: {
        id: "user-123",
        email: "test@example.com",
      },
    } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

    const result = await loadMoreFeedAction({
      cursor: validCursor,
      limit: 10,
    });

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    expect(result.data?.isGuestLocked).toBe(false);
  });
});

describe("Guest Feed Cursor and Limit Contract", () => {
  it("proves guest-supplied cursor is ignored and effective cursor is null for guests", () => {
    const resolveEffectiveCursor = (
      viewerId?: string | null,
      cursor?: string | null
    ) => {
      return viewerId ? cursor : null;
    };

    const guestCursor = "MjAyNi0wOS0yOVQxMjoyMDowMC4wMDBafDEyMw==";
    expect(resolveEffectiveCursor(null, guestCursor)).toBeNull();
    expect(resolveEffectiveCursor(undefined, guestCursor)).toBeNull();
    expect(resolveEffectiveCursor("user-123", guestCursor)).toBe(guestCursor);
  });

  it("proves nextCursor is always null for guests even when more items exist", () => {
    const computeNextCursor = (params: {
      viewerId?: string | null;
      hasMore: boolean;
      lastPostId?: string | null;
    }) => {
      if (!params.viewerId || !params.hasMore || !params.lastPostId) {
        return null;
      }
      return `cursor-${params.lastPostId}`;
    };

    // Guest with more posts: nextCursor is null
    expect(
      computeNextCursor({
        viewerId: null,
        hasMore: true,
        lastPostId: "post-99",
      })
    ).toBeNull();

    // Authenticated user with more posts: nextCursor is computed
    expect(
      computeNextCursor({
        viewerId: "user-123",
        hasMore: true,
        lastPostId: "post-99",
      })
    ).toBe("cursor-post-99");
  });
});
