import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  isAdmin,
  isUserSuspended,
  assertCanPerformAction,
  requireAdmin,
} from "./auth";
import {
  suspendUserAction,
  unsuspendUserAction,
  listUsersAction,
} from "./users";
import { adminUpdateTitleAction, adminSetPublishableAction } from "./catalog";
import {
  adminDeleteReview,
  adminDeletePost,
  adminDeleteCollection,
  adminDeleteMessage,
} from "./content";
import {
  submitReportAction,
  listReportsAction,
  resolveReportAction,
  dismissReportAction,
} from "./reports";
import { approveNewsItemAction, rejectNewsItemAction } from "./news";

// Mock dependencies
vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ success: true }),
}));

// Hoisted DB mock
const { mockDb } = vi.hoisted(() => {
  const mockDb = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([]),
    offset: vi.fn().mockReturnThis(),
    leftJoin: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    returning: vi
      .fn()
      .mockResolvedValue([
        { id: "123e4567-e89b-12d3-a456-426614174000", status: "pending" },
      ]),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
  };
  return { mockDb };
});

vi.mock("@/db", () => ({
  db: mockDb,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

import { getCurrentUser } from "@/lib/auth/get-user";

describe("Phase 14: Admin Dashboard & Role System", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ADMIN_USER_ID;
    delete process.env.ADMIN_EMAIL;
  });

  describe("1. Database-Backed Role Check (isAdmin)", () => {
    it("returns true when profile object has role 'admin'", async () => {
      expect(await isAdmin({ role: "admin" })).toBe(true);
    });

    it("returns false when profile object has role 'user'", async () => {
      expect(await isAdmin({ role: "user" })).toBe(false);
    });

    it("returns false for null, undefined, or empty role", async () => {
      expect(await isAdmin(null)).toBe(false);
      expect(await isAdmin(undefined)).toBe(false);
      expect(await isAdmin({ role: "" })).toBe(false);
      expect(await isAdmin({ role: null })).toBe(false);
    });

    it("queries database when a userId string is passed", async () => {
      mockDb.limit.mockResolvedValueOnce([{ role: "admin" }] as never);
      const result = await isAdmin("user-admin-uuid");
      expect(result).toBe(true);

      mockDb.limit.mockResolvedValueOnce([{ role: "user" }] as never);
      const userResult = await isAdmin("user-regular-uuid");
      expect(userResult).toBe(false);
    });

    it("strictly ignores legacy environment variables", async () => {
      process.env.ADMIN_USER_ID = "env-admin-uuid";
      process.env.ADMIN_EMAIL = "admin@example.com";

      // Even if env vars match, if DB role is 'user', isAdmin must return false
      expect(await isAdmin({ role: "user" })).toBe(false);

      mockDb.limit.mockResolvedValueOnce([{ role: "user" }] as never);
      expect(await isAdmin("env-admin-uuid")).toBe(false);
    });
  });

  describe("2. User Suspension Check & Action Guard", () => {
    it("recognizes suspended state from profile object or DB query", async () => {
      expect(await isUserSuspended({ isSuspended: true })).toBe(true);
      expect(await isUserSuspended({ isSuspended: false })).toBe(false);

      mockDb.limit.mockResolvedValueOnce([{ isSuspended: true }] as never);
      expect(await isUserSuspended("target-uuid")).toBe(true);
    });

    it("assertCanPerformAction blocks suspended users with descriptive message", async () => {
      mockDb.limit.mockResolvedValueOnce([{ isSuspended: true }] as never);
      const res = await assertCanPerformAction("suspended-user-id");
      expect(res.allowed).toBe(false);
      expect(res.error).toBe(
        "Account suspended. You cannot create or modify content."
      );
    });

    it("assertCanPerformAction allows active non-suspended users", async () => {
      mockDb.limit.mockResolvedValueOnce([{ isSuspended: false }] as never);
      const res = await assertCanPerformAction("active-user-id");
      expect(res.allowed).toBe(true);
      expect(res.error).toBeUndefined();
    });

    it("assertCanPerformAction allows users with no profile record found (default safe)", async () => {
      mockDb.limit.mockResolvedValueOnce([] as never);
      const res = await assertCanPerformAction("no-profile-user-id");
      expect(res.allowed).toBe(true);
      expect(res.error).toBeUndefined();
    });
  });

  describe("2.1. requireAdmin Guard Security & Suspension Verification", () => {
    it("rejects unauthenticated callers when session is null", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce(null);
      const res = await requireAdmin();
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toBe("Authentication required.");
      }
    });

    it("rejects callers whose DB role is 'user'", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "user-123" },
      } as never);
      mockDb.limit.mockResolvedValueOnce([
        { role: "user", isSuspended: false },
      ] as never);

      const res = await requireAdmin();
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toBe("Forbidden: Administrative access required.");
      }
    });

    it("strictly rejects suspended admin accounts from accessing admin endpoints", async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: "admin-suspended-id" },
      } as never);
      mockDb.limit.mockResolvedValueOnce([
        { role: "admin", isSuspended: true },
      ] as never);

      const res = await requireAdmin();
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toBe(
          "Account suspended. Administrative access blocked."
        );
      }
    });

    it("authorizes active non-suspended admin accounts based on DB query", async () => {
      const session = { user: { id: "admin-active-id" } };
      vi.mocked(getCurrentUser).mockResolvedValueOnce(session as never);
      mockDb.limit.mockResolvedValueOnce([
        { role: "admin", isSuspended: false },
      ] as never);

      const res = await requireAdmin();
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.user).toEqual(session);
      }
    });
  });

  describe("3. Non-Admin Access Rejection on All Admin Actions", () => {
    beforeEach(() => {
      vi.mocked(getCurrentUser).mockResolvedValue({
        user: { id: "regular-user-id", email: "user@example.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      // DB returns role='user' for this caller
      mockDb.limit.mockResolvedValue([{ role: "user" }] as never);
    });

    it("blocks non-admin from suspendUserAction", async () => {
      const res = await suspendUserAction({
        userId: "123e4567-e89b-12d3-a456-426614174000",
      });
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from unsuspendUserAction", async () => {
      const res = await unsuspendUserAction({
        userId: "123e4567-e89b-12d3-a456-426614174000",
      });
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from listUsersAction", async () => {
      const res = await listUsersAction();
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from adminUpdateTitleAction", async () => {
      const res = await adminUpdateTitleAction({
        titleId: "123e4567-e89b-12d3-a456-426614174000",
        title: "Unauthorized Title",
      });
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from adminSetPublishableAction", async () => {
      const res = await adminSetPublishableAction(
        "123e4567-e89b-12d3-a456-426614174000",
        true
      );
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from adminDeleteReview", async () => {
      const res = await adminDeleteReview(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from adminDeletePost", async () => {
      const res = await adminDeletePost("123e4567-e89b-12d3-a456-426614174000");
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from adminDeleteCollection", async () => {
      const res = await adminDeleteCollection(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from adminDeleteMessage", async () => {
      const res = await adminDeleteMessage(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from listReportsAction", async () => {
      const res = await listReportsAction();
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from resolveReportAction", async () => {
      const res = await resolveReportAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from dismissReportAction", async () => {
      const res = await dismissReportAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from approveNewsItemAction", async () => {
      const res = await approveNewsItemAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });

    it("blocks non-admin from rejectNewsItemAction", async () => {
      const res = await rejectNewsItemAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/administrative access required/i);
    });
  });

  describe("4. Suspension Safeguards", () => {
    beforeEach(() => {
      vi.mocked(getCurrentUser).mockResolvedValue({
        user: { id: "admin-caller-id", email: "admin@kanonlight.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);
    });

    it("prevents an admin from suspending their own account", async () => {
      const adminId = "123e4567-e89b-12d3-a456-426614174099";
      vi.mocked(getCurrentUser).mockResolvedValueOnce({
        user: { id: adminId, email: "admin@kanonlight.com" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      // Caller is admin
      mockDb.limit.mockResolvedValueOnce([{ role: "admin" }] as never);

      const res = await suspendUserAction({
        userId: adminId,
        reason: "Testing self-suspension refusal",
      });

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/cannot suspend your own account/i);
    });

    it("prevents an admin from suspending another administrator", async () => {
      // 1. Caller is admin
      mockDb.limit.mockResolvedValueOnce([{ role: "admin" }] as never);
      // 2. Target user is also an admin
      mockDb.limit.mockResolvedValueOnce([
        { id: "other-admin-id", role: "admin" },
      ] as never);

      const res = await suspendUserAction({
        userId: "123e4567-e89b-12d3-a456-426614174001",
        reason: "Testing another-admin suspension refusal",
      });

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/cannot suspend another administrator/i);
    });
  });

  describe("5. Reports Submission & Moderation Lifecycle", () => {
    it("allows authenticated non-suspended user to submit a report", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue({
        user: { id: "reporter-user-id" },
        profile: { isSuspended: false },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      mockDb.returning.mockResolvedValueOnce([
        { id: "123e4567-e89b-12d3-a456-426614174000", status: "pending" },
      ] as never);

      const res = await submitReportAction({
        targetType: "post",
        targetId: "123e4567-e89b-12d3-a456-426614174002",
        reason: "Contains major unmarked spoilers in text body.",
      });

      expect(res.success).toBe(true);
      expect(res.data?.status).toBe("pending");
    });

    it("blocks suspended users from submitting reports", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue({
        user: { id: "suspended-reporter-id" },
        profile: { isSuspended: true },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      const res = await submitReportAction({
        targetType: "post",
        targetId: "123e4567-e89b-12d3-a456-426614174002",
        reason: "Test report reason",
      });

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/account suspended/i);
    });

    it("allows admin to resolve a report", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue({
        user: { id: "admin-id" },
      } as unknown as Awaited<ReturnType<typeof getCurrentUser>>);

      mockDb.limit.mockResolvedValueOnce([{ role: "admin" }] as never);
      mockDb.returning.mockResolvedValueOnce([
        { id: "123e4567-e89b-12d3-a456-426614174000", status: "resolved" },
      ] as never);

      const res = await resolveReportAction(
        "123e4567-e89b-12d3-a456-426614174000"
      );
      expect(res.success).toBe(true);
      expect(res.data?.status).toBe("resolved");
    });
  });
});
