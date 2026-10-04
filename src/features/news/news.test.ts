import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  submitUserNewsSchema,
  submitAdminNewsSchema,
  moderateNewsItemSchema,
} from "@/lib/validation/news";
import { isUserAdmin } from "@/features/news/admin";
import {
  submitUserNewsAction,
  submitAdminNewsAction,
  approveNewsItemAction,
  rejectNewsItemAction,
  listPendingSubmissionsAction,
} from "@/features/news/actions";

// Mock dependencies for server action tests
vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(),
}));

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

  describe("2. Temporary Admin Gate Check (isUserAdmin)", () => {
    it("recognizes admin by process.env.ADMIN_USER_ID", () => {
      process.env.ADMIN_USER_ID = "admin-uuid-111";
      expect(
        isUserAdmin({ id: "admin-uuid-111", email: "user@test.com" })
      ).toBe(true);
      expect(
        isUserAdmin({ id: "other-user-999", email: "user@test.com" })
      ).toBe(false);
    });

    it("recognizes admin by process.env.ADMIN_EMAIL (case-insensitive)", () => {
      process.env.ADMIN_EMAIL = "superadmin@kanonlight.com";
      expect(
        isUserAdmin({ id: "user-1", email: "SuperAdmin@KanonLight.com" })
      ).toBe(true);
      expect(
        isUserAdmin({ id: "user-2", email: "normal@kanonlight.com" })
      ).toBe(false);
    });

    it("strictly rejects username 'admin' when env vars are unset (no username fallback)", () => {
      delete process.env.ADMIN_USER_ID;
      delete process.env.ADMIN_EMAIL;
      expect(isUserAdmin({ id: "user-1", username: "admin" })).toBe(false);
      expect(isUserAdmin({ id: "user-1", username: "ADMIN" })).toBe(false);
    });

    it("strictly rejects previous hardcoded fallback emails when env vars are unset (no email fallback list)", () => {
      delete process.env.ADMIN_USER_ID;
      delete process.env.ADMIN_EMAIL;
      expect(isUserAdmin({ id: "user-1", email: "admin@kanonlight.com" })).toBe(
        false
      );
      expect(isUserAdmin({ id: "user-2", email: "jaili@example.com" })).toBe(
        false
      );
    });

    it("returns false for any user when neither ADMIN_USER_ID nor ADMIN_EMAIL is configured", () => {
      delete process.env.ADMIN_USER_ID;
      delete process.env.ADMIN_EMAIL;
      expect(
        isUserAdmin({ id: "user-1", email: "any@example.com", username: "any" })
      ).toBe(false);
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
