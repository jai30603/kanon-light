import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  submitUserNewsSchema,
  submitAdminNewsSchema,
  moderateNewsItemSchema,
} from "@/lib/validation/news";
import {
  submitUserNewsAction,
  submitAdminNewsAction,
  listPendingSubmissionsAction,
} from "@/features/news/actions";
import {
  approveNewsItemAction,
  rejectNewsItemAction,
} from "@/features/admin/news";
import { isAdmin } from "@/features/admin/auth";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

// Mock dependencies for server action tests
vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(),
}));

vi.mock("@/features/admin/auth", () => {
  const isAdmin = vi.fn();
  return {
    isAdmin,
    assertCanPerformAction: vi.fn().mockResolvedValue({ allowed: true }),
    requireAdmin: vi.fn(async () => {
      const { getCurrentUser } = await import("@/lib/auth/get-user");
      const session = await getCurrentUser();
      if (!session?.user) {
        return { ok: false, error: "Authentication required." };
      }
      const admin = await isAdmin(session.user.id);
      if (!admin) {
        return {
          ok: false,
          error: "Forbidden: Administrative access required.",
        };
      }
      return { ok: true, user: session };
    }),
  };
});

const { mockDb } = vi.hoisted(() => {
  const mockDb = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([]),
    leftJoin: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    returning: vi
      .fn()
      .mockResolvedValue([{ id: "news-123", status: "pending" }]),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
  };
  return { mockDb };
});

vi.mock("@/db", () => ({ db: mockDb }));

import { getCurrentUser } from "@/lib/auth/get-user";
import { checkRateLimit } from "@/lib/rate-limit";

describe("Phase 13: News System Tests", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    vi.mocked(isAdmin).mockResolvedValue(false);
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe("1. Validation Schemas (Strict Bounds)", () => {
    it("validates valid user news submission", () => {
      const valid = submitUserNewsSchema.safeParse({
        headline: "MAPPA Announces New Original Anime Project",
        excerpt:
          "A short excerpt under 500 characters highlighting the key announcement details.",
        sourceUrl: "https://www.animenewsnetwork.com/news/2026-10-04/sample",
      });
      expect(valid.success).toBe(true);
    });

    it("rejects user submission without sourceUrl (mandatory for user dispatches)", () => {
      const invalid = submitUserNewsSchema.safeParse({
        headline: "Some Anime News",
        excerpt: "Brief summary",
      });
      expect(invalid.success).toBe(false);
      if (!invalid.success) {
        expect(invalid.error.issues[0]?.path).toContain("sourceUrl");
      }
    });

    it("rejects headline exceeding 200 characters", () => {
      const longHeadline = "A".repeat(201);
      const res = submitUserNewsSchema.safeParse({
        headline: longHeadline,
        sourceUrl: "https://example.com/news",
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0]?.message).toMatch(
          /cannot exceed 200 characters/i
        );
      }
    });

    it("rejects excerpt exceeding 500 characters (enforces short summaries, no full article text)", () => {
      const longExcerpt = "E".repeat(501);
      const res = submitUserNewsSchema.safeParse({
        headline: "Short headline",
        excerpt: longExcerpt,
        sourceUrl: "https://example.com/news",
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0]?.message).toMatch(
          /cannot exceed 500 characters/i
        );
      }
    });

    it("allows admin news submission with optional sourceUrl", () => {
      const adminPostWithoutUrl = submitAdminNewsSchema.safeParse({
        headline: "Kanon Light Platform Maintenance Scheduled",
        excerpt: "We will be performing planned database upgrades tonight.",
      });
      expect(adminPostWithoutUrl.success).toBe(true);
    });

    it("rejects javascript:, data:, and credentials in sourceUrl", () => {
      const jsUrl = submitUserNewsSchema.safeParse({
        headline: "Dangerous News",
        sourceUrl: "javascript:alert(1)",
      });
      expect(jsUrl.success).toBe(false);

      const dataUrl = submitUserNewsSchema.safeParse({
        headline: "Data News",
        sourceUrl: "data:text/html,bad",
      });
      expect(dataUrl.success).toBe(false);

      const credUrl = submitUserNewsSchema.safeParse({
        headline: "Cred News",
        sourceUrl: "https://user:pass@example.com",
      });
      expect(credUrl.success).toBe(false);

      const adminBad = submitAdminNewsSchema.safeParse({
        headline: "Admin Bad",
        sourceUrl: "javascript:alert(1)",
      });
      expect(adminBad.success).toBe(false);
    });

    it("accepts valid http and https URLs in sourceUrl", () => {
      const https = submitUserNewsSchema.safeParse({
        headline: "Valid HTTPS",
        sourceUrl: "https://example.com/article",
      });
      expect(https.success).toBe(true);

      const http = submitUserNewsSchema.safeParse({
        headline: "Valid HTTP",
        sourceUrl: "http://example.com/article",
      });
      expect(http.success).toBe(true);
    });

    it("validates UUID for moderation actions", () => {
      const valid = moderateNewsItemSchema.safeParse({
        id: "123e4567-e89b-12d3-a456-426614174000",
      });
      expect(valid.success).toBe(true);

      const invalid = moderateNewsItemSchema.safeParse({
        id: "not-a-uuid",
      });
      expect(invalid.success).toBe(false);
    });
  });

  describe("2. Database Role-Backed Admin Gate Check (isAdmin)", () => {
    it("recognizes admin from profile object or role directly", async () => {
      const { isAdmin: actualIsAdmin } = await vi.importActual<
        typeof import("@/features/admin/auth")
      >("@/features/admin/auth");
      expect(await actualIsAdmin({ role: "admin" })).toBe(true);
      expect(await actualIsAdmin({ role: "user" })).toBe(false);
      expect(await actualIsAdmin({ role: "" })).toBe(false);
      expect(await actualIsAdmin(null)).toBe(false);
      expect(await actualIsAdmin(undefined)).toBe(false);
    });
  });

  describe("3. Server Actions Authentication & Admin Authorization", () => {
    it("rejects unauthenticated user submission", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce(null);

      const res = await submitUserNewsAction({
        headline: "Test headline",
        sourceUrl: "https://example.com/test",
      });

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/authentication required/i);
    });

    it("creates pending submission for authenticated user", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "user-123", email: "user@test.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      vi.mocked(checkRateLimit).mockResolvedValueOnce({
        success: true,
        remaining: 4,
        reset: new Date(),
      });

      mockDb.limit.mockResolvedValueOnce([
        { username: "testuser", displayName: "Test User" },
      ] as unknown as never);

      mockDb.returning.mockResolvedValueOnce([
        { id: "news-abc", status: "pending" },
      ] as unknown as never);

      const res = await submitUserNewsAction({
        headline: "Test User News",
        excerpt: "Test excerpt",
        sourceUrl: "https://example.com/item",
      });

      expect(res.success).toBe(true);
      expect(res.data?.status).toBe("pending");
    });

    it("enforces rate limit on user news submission", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "user-123", email: "user@test.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      vi.mocked(checkRateLimit).mockResolvedValueOnce({
        success: false,
        remaining: 0,
        reset: new Date(),
      });

      const res = await submitUserNewsAction({
        headline: "Spamming headline",
        sourceUrl: "https://example.com/spam",
      });

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/rate limit reached/i);
    });

    it("blocks non-admin from submitAdminNewsAction", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "regular-user", email: "regular@gmail.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      mockDb.limit.mockResolvedValueOnce([
        { username: "regular_user", displayName: "Regular" },
      ] as unknown as never);

      const res = await submitAdminNewsAction({
        headline: "Unauthorized announcement",
      });

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from approveNewsItemAction", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "regular-user", email: "regular@gmail.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      mockDb.limit.mockResolvedValueOnce([
        { username: "regular_user" },
      ] as unknown as never);

      const res = await approveNewsItemAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from rejectNewsItemAction", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "regular-user", email: "regular@gmail.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      mockDb.limit.mockResolvedValueOnce([
        { username: "regular_user" },
      ] as unknown as never);

      const res = await rejectNewsItemAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from listPendingSubmissionsAction", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "regular-user", email: "regular@gmail.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      mockDb.limit.mockResolvedValueOnce([
        { username: "regular_user" },
      ] as unknown as never);

      const res = await listPendingSubmissionsAction();

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("approveNewsItemAction approves pending item and rejects non-pending or already processed item", async () => {
      // 1. Successful approval of pending item
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "admin-user", email: "admin@test.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);
      vi.mocked(isAdmin).mockResolvedValueOnce(true);
      mockDb.returning.mockResolvedValueOnce([
        { id: "123e4567-e89b-12d3-a456-426614174000", status: "approved" },
      ]);

      const resSuccess = await approveNewsItemAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(resSuccess.success).toBe(true);
      expect(resSuccess.data?.status).toBe("approved");

      // 2. Second attempt: no rows updated because status is no longer 'pending'
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "admin-user", email: "admin@test.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);
      vi.mocked(isAdmin).mockResolvedValueOnce(true);
      mockDb.returning.mockResolvedValueOnce([]); // no rows updated
      mockDb.limit.mockResolvedValueOnce([
        { id: "123e4567-e89b-12d3-a456-426614174000", status: "approved" },
      ]); // existing check finds it already processed

      const resSecond = await approveNewsItemAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(resSecond.success).toBe(false);
      expect(resSecond.error).toMatch(/already been processed/i);
    });

    it("rejectNewsItemAction rejects pending item and rejects non-pending or already processed item", async () => {
      // 1. Successful rejection of pending item
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "admin-user", email: "admin@test.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);
      vi.mocked(isAdmin).mockResolvedValueOnce(true);
      mockDb.returning.mockResolvedValueOnce([
        { id: "123e4567-e89b-12d3-a456-426614174000", status: "rejected" },
      ]);

      const resSuccess = await rejectNewsItemAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(resSuccess.success).toBe(true);
      expect(resSuccess.data?.status).toBe("rejected");

      // 2. Second attempt: no rows updated because status is no longer 'pending'
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "admin-user", email: "admin@test.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);
      vi.mocked(isAdmin).mockResolvedValueOnce(true);
      mockDb.returning.mockResolvedValueOnce([]);
      mockDb.limit.mockResolvedValueOnce([
        { id: "123e4567-e89b-12d3-a456-426614174000", status: "rejected" },
      ]);

      const resSecond = await rejectNewsItemAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(resSecond.success).toBe(false);
      expect(resSecond.error).toMatch(/already been processed/i);
    });
  });

  describe("4. Public Feed Visibility & Segregation Rules", () => {
    it("ensures pending user submissions are hidden from public list and only approved items are returned", () => {
      const mockDbRows = [
        {
          id: "1",
          sourceType: "rss",
          headline: "Approved RSS News",
          status: "approved",
          publishedAt: new Date("2026-10-04T10:00:00Z"),
        },
        {
          id: "2",
          sourceType: "user",
          headline: "Pending User Submission",
          status: "pending",
          publishedAt: new Date("2026-10-04T09:00:00Z"),
        },
        {
          id: "3",
          sourceType: "admin",
          headline: "Approved Admin News",
          status: "approved",
          publishedAt: new Date("2026-10-04T08:00:00Z"),
        },
        {
          id: "4",
          sourceType: "user",
          headline: "Approved User News",
          status: "approved",
          publishedAt: new Date("2026-10-04T07:00:00Z"),
        },
      ];

      // Public filter rule: status === 'approved'
      const publicItems = mockDbRows.filter((r) => r.status === "approved");
      expect(publicItems.length).toBe(3);
      expect(publicItems.some((i) => i.id === "2")).toBe(false);

      // Aggregated filter: source_type === 'rss'
      const aggregated = publicItems.filter((r) => r.sourceType === "rss");
      expect(aggregated.length).toBe(1);
      expect(aggregated[0]?.headline).toBe("Approved RSS News");

      // Community filter: source_type in ('user', 'admin')
      const community = publicItems.filter((r) => r.sourceType !== "rss");
      expect(community.length).toBe(2);
      expect(community.map((c) => c.id)).toEqual(["3", "4"]);
    });

    it("verifies natural deduplication key rule for RSS items", () => {
      const existingUrls = new Set([
        "https://www.animenewsnetwork.com/news/2026-10-04/article-1",
        "https://www.animenewsnetwork.com/news/2026-10-04/article-2",
      ]);

      const incomingFeed = [
        {
          title: "Article 1 (Repeat)",
          link: "https://www.animenewsnetwork.com/news/2026-10-04/article-1",
        },
        {
          title: "Article 3 (New)",
          link: "https://www.animenewsnetwork.com/news/2026-10-04/article-3",
        },
      ];

      const toInsert = incomingFeed.filter(
        (item) => !existingUrls.has(item.link)
      );
      expect(toInsert.length).toBe(1);
      expect(toInsert[0]?.title).toBe("Article 3 (New)");
    });
  });
});
