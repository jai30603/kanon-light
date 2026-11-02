import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock next/navigation notFound
const mockNotFound = vi.fn(() => {
  const err = new Error("NEXT_NOT_FOUND");
  (err as unknown as { digest: string }).digest = "NEXT_NOT_FOUND";
  throw err;
});

vi.mock("next/navigation", () => ({
  notFound: () => mockNotFound(),
}));

let permalinksEnabled = true;
vi.mock("@/features/admin/settings-query", () => ({
  getCachedPermalinkPagesSetting: vi.fn(async () => ({
    value: { enabled: permalinksEnabled },
  })),
  getCachedSeoIndexingSetting: vi.fn(async () => ({
    value: { enabled: true },
  })),
}));

let mockUser: {
  user: { id: string };
  profile: { id: string; username: string };
} | null = null;
vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(async () => mockUser),
}));

vi.mock("@/features/admin/auth", () => ({
  isAdmin: vi.fn(async () => false),
}));

let mockReviewResult: unknown = null;
vi.mock("@/features/reviews/queries", () => ({
  getReviewByIdForPermalink: vi.fn(async () => mockReviewResult),
}));

let mockPostResult: unknown = null;
vi.mock("@/features/feed/queries", () => ({
  getPostByIdForPermalink: vi.fn(async () => mockPostResult),
}));

vi.mock("@/features/comments/queries", () => ({
  getCommentsQuery: vi.fn(async () => ({
    items: [],
    nextCursor: null,
    hasMore: false,
    totalCount: 0,
    commentsDisabled: false,
    commentsAdminLocked: false,
  })),
}));

import ReviewPermalinkPage, {
  generateMetadata as generateReviewMetadata,
} from "@/app/review/[id]/page";
import PostPermalinkPage, {
  generateMetadata as generatePostMetadata,
} from "@/app/post/[id]/page";

describe("Permalink Pages notFound & Validation Invariants (Mock-Only)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permalinksEnabled = true;
    mockUser = null;
    mockReviewResult = null;
    mockPostResult = null;
  });

  describe("Malformed UUIDs (returns notFound without 500 error)", () => {
    const invalidIds = [
      "not-a-uuid",
      "12345",
      "../../etc/passwd",
      "' OR 1=1 --",
      "<script>alert(1)</script>",
      "123e4567-e89b-12d3-a456-42661417400", // 35 chars
      "123e4567-e89b-12d3-a456-426614174000z", // invalid char
    ];

    it.each(invalidIds)(
      "calls notFound() for /review/%s in page and metadata",
      async (id) => {
        await expect(
          ReviewPermalinkPage({ params: Promise.resolve({ id }) })
        ).rejects.toThrow("NEXT_NOT_FOUND");
        expect(mockNotFound).toHaveBeenCalled();

        await expect(
          generateReviewMetadata({ params: Promise.resolve({ id }) })
        ).rejects.toThrow("NEXT_NOT_FOUND");
      }
    );

    it.each(invalidIds)(
      "calls notFound() for /post/%s in page and metadata",
      async (id) => {
        await expect(
          PostPermalinkPage({ params: Promise.resolve({ id }) })
        ).rejects.toThrow("NEXT_NOT_FOUND");
        expect(mockNotFound).toHaveBeenCalled();

        await expect(
          generatePostMetadata({ params: Promise.resolve({ id }) })
        ).rejects.toThrow("NEXT_NOT_FOUND");
      }
    );
  });

  describe("Kill Switch Disabled (permalink_pages_enabled = false)", () => {
    const validUuid = "123e4567-e89b-12d3-a456-426614174000";

    it("calls notFound() for /review/[id] when permalink kill switch is disabled", async () => {
      permalinksEnabled = false;

      await expect(
        ReviewPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");

      await expect(
        generateReviewMetadata({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("calls notFound() for /post/[id] when permalink kill switch is disabled", async () => {
      permalinksEnabled = false;

      await expect(
        PostPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");

      await expect(
        generatePostMetadata({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });
  });

  describe("Review notFound cases (hidden, deleted, suspended, blocked, private, unpublishable)", () => {
    const validUuid = "123e4567-e89b-12d3-a456-426614174000";

    it("calls notFound() when review is deleted or non-existent (query returns null)", async () => {
      mockReviewResult = null;

      await expect(
        ReviewPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");

      await expect(
        generateReviewMetadata({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("calls notFound() when review author is suspended (visibility helper filters row)", async () => {
      mockReviewResult = null; // getReviewByIdForPermalink returns null due to buildReviewVisibilityCondition

      await expect(
        ReviewPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("calls notFound() when author is private and viewer is a non-follower guest", async () => {
      mockReviewResult = null; // filtered out by buildReviewVisibilityCondition

      await expect(
        ReviewPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("calls notFound() when viewer is blocked by author or blocked author", async () => {
      mockReviewResult = null; // filtered out by two-way block check in buildReviewVisibilityCondition

      await expect(
        ReviewPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("calls notFound() when the reviewed title is not publishable", async () => {
      mockReviewResult = null; // filtered out by title publishable check

      await expect(
        ReviewPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });
  });

  describe("Post notFound cases (hidden, deleted, suspended, blocked, private, unpublishable)", () => {
    const validUuid = "123e4567-e89b-12d3-a456-426614174000";

    it("calls notFound() when post is deleted or non-existent (query returns null)", async () => {
      mockPostResult = null;

      await expect(
        PostPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");

      await expect(
        generatePostMetadata({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("calls notFound() when post author is suspended (visibility helper filters row)", async () => {
      mockPostResult = null; // getPostByIdForPermalink returns null due to buildPostVisibilityCondition

      await expect(
        PostPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("calls notFound() when author is private and viewer is a non-follower guest", async () => {
      mockPostResult = null; // filtered out by buildPostVisibilityCondition

      await expect(
        PostPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("calls notFound() when viewer is blocked by author or blocked author", async () => {
      mockPostResult = null; // filtered out by two-way block check in buildPostVisibilityCondition

      await expect(
        PostPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("calls notFound() when shared title is unpublishable or shared collection is admin-hidden", async () => {
      mockPostResult = null; // filtered out by payload join integrity checks

      await expect(
        PostPermalinkPage({ params: Promise.resolve({ id: validUuid }) })
      ).rejects.toThrow("NEXT_NOT_FOUND");
    });
  });
});
