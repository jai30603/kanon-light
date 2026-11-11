import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  updateTasteOptOutAction,
  updateTasteMatchNotificationsAction,
  runTasteValidationAction,
} from "./actions";
import { requireActiveUser } from "@/lib/auth/active-user";
import { requireAdmin } from "@/features/admin/auth";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import { DEFAULT_TASTE_CIRCLE_CONFIG } from "@/lib/validation/settings";
import { db } from "@/db";
import { revalidatePath } from "next/cache";
import type { CurrentUserSession } from "@/lib/auth/get-user";

vi.mock("@/lib/auth/active-user", () => ({
  requireActiveUser: vi.fn(),
}));

vi.mock("@/features/admin/auth", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedTasteCircleConfigSetting: vi.fn(),
}));

vi.mock("@/features/catalog/queries", () => ({
  isDevUnpublishedMode: vi.fn().mockReturnValue(true),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/db", () => ({
  db: {
    update: vi.fn(),
    execute: vi.fn(),
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

describe("updateTasteOptOutAction", () => {
  const mockedRequireActiveUser = vi.mocked(requireActiveUser);
  const mockedDbUpdate = vi.mocked(db.update);
  const mockedRevalidatePath = vi.mocked(revalidatePath);

  const mockActiveSession = {
    user: { id: "user-123" },
    profile: { id: "user-123" },
  } as unknown as CurrentUserSession;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails when unauthenticated", async () => {
    mockedRequireActiveUser.mockResolvedValueOnce({
      ok: false,
      error: "Authentication required",
      code: "unauthenticated",
    });

    const res = await updateTasteOptOutAction({ optOut: true });
    expect(res.success).toBe(false);
    expect(res.code).toBe("unauthenticated");
    expect(mockedDbUpdate).not.toHaveBeenCalled();
  });

  it("fails when suspended", async () => {
    mockedRequireActiveUser.mockResolvedValueOnce({
      ok: false,
      error: "Your account is suspended",
      code: "suspended",
    });

    const res = await updateTasteOptOutAction({ optOut: true });
    expect(res.success).toBe(false);
    expect(res.code).toBe("suspended");
    expect(mockedDbUpdate).not.toHaveBeenCalled();
  });

  it("fails on invalid input", async () => {
    mockedRequireActiveUser.mockResolvedValueOnce({
      ok: true,
      user: mockActiveSession,
    });

    const res = await updateTasteOptOutAction({ optOut: "invalid" });
    expect(res.success).toBe(false);
    expect(mockedDbUpdate).not.toHaveBeenCalled();
  });

  it("updates caller's profile and revalidates /settings and /taste", async () => {
    mockedRequireActiveUser.mockResolvedValueOnce({
      ok: true,
      user: mockActiveSession,
    });

    const whereMock = vi.fn().mockResolvedValueOnce([]);
    const setMock = vi.fn().mockReturnValue({ where: whereMock });
    mockedDbUpdate.mockReturnValueOnce({
      set: setMock,
    } as unknown as ReturnType<typeof db.update>);

    const res = await updateTasteOptOutAction({ optOut: true });
    expect(res.success).toBe(true);
    expect(res.data).toEqual({ optOut: true });

    expect(setMock).toHaveBeenCalledWith(
      expect.objectContaining({
        tasteCircleOptOut: true,
      })
    );
    expect(mockedRevalidatePath).toHaveBeenCalledWith("/settings");
    expect(mockedRevalidatePath).toHaveBeenCalledWith("/taste");
  });
});

describe("updateTasteMatchNotificationsAction", () => {
  const mockedRequireActiveUser = vi.mocked(requireActiveUser);
  const mockedDbUpdate = vi.mocked(db.update);
  const mockedRevalidatePath = vi.mocked(revalidatePath);

  const mockActiveSession = {
    user: { id: "user-123" },
    profile: { id: "user-123" },
  } as unknown as CurrentUserSession;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails when unauthenticated", async () => {
    mockedRequireActiveUser.mockResolvedValueOnce({
      ok: false,
      error: "Authentication required",
      code: "unauthenticated",
    });

    const res = await updateTasteMatchNotificationsAction({ enabled: true });
    expect(res.success).toBe(false);
    expect(res.code).toBe("unauthenticated");
    expect(mockedDbUpdate).not.toHaveBeenCalled();
  });

  it("fails when suspended", async () => {
    mockedRequireActiveUser.mockResolvedValueOnce({
      ok: false,
      error: "Your account is suspended",
      code: "suspended",
    });

    const res = await updateTasteMatchNotificationsAction({ enabled: true });
    expect(res.success).toBe(false);
    expect(res.code).toBe("suspended");
    expect(mockedDbUpdate).not.toHaveBeenCalled();
  });

  it("fails on invalid input", async () => {
    mockedRequireActiveUser.mockResolvedValueOnce({
      ok: true,
      user: mockActiveSession,
    });

    const res = await updateTasteMatchNotificationsAction({
      enabled: "not-bool",
    });
    expect(res.success).toBe(false);
    expect(mockedDbUpdate).not.toHaveBeenCalled();
  });

  it("updates caller's profile tasteMatchNotifications and revalidates /settings", async () => {
    mockedRequireActiveUser.mockResolvedValueOnce({
      ok: true,
      user: mockActiveSession,
    });

    const whereMock = vi.fn().mockResolvedValueOnce([]);
    const setMock = vi.fn().mockReturnValue({ where: whereMock });
    mockedDbUpdate.mockReturnValueOnce({
      set: setMock,
    } as unknown as ReturnType<typeof db.update>);

    const res = await updateTasteMatchNotificationsAction({ enabled: true });
    expect(res.success).toBe(true);
    expect(res.data).toEqual({ enabled: true });

    expect(setMock).toHaveBeenCalledWith(
      expect.objectContaining({
        tasteMatchNotifications: true,
      })
    );
    expect(mockedRevalidatePath).toHaveBeenCalledWith("/settings");
  });
});

describe("runTasteValidationAction", () => {
  const mockedRequireAdmin = vi.mocked(requireAdmin);
  const mockedGetConfig = vi.mocked(getCachedTasteCircleConfigSetting);
  const mockedDbExecute = vi.mocked(db.execute);

  let simulatedTime = 1_000_000;

  const mockAdminSession = {
    user: { id: "admin-1" },
    profile: { id: "admin-1", role: "admin" },
  } as unknown as CurrentUserSession;

  beforeEach(() => {
    simulatedTime += 120_000; // 120s later, beyond the 60s cooldown
    vi.spyOn(Date, "now").mockImplementation(() => simulatedTime);
    vi.clearAllMocks();
    mockedGetConfig.mockResolvedValue({
      success: true,
      value: DEFAULT_TASTE_CIRCLE_CONFIG,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fails when caller is not an admin", async () => {
    mockedRequireAdmin.mockResolvedValueOnce({
      ok: false,
      error: "Forbidden: Administrative access required.",
    });

    const res = await runTasteValidationAction();
    expect(res.success).toBe(false);
    expect(res.error).toContain("Forbidden");
    expect(mockedDbExecute).not.toHaveBeenCalled();
  });

  it("returns not_enough_data when users with 10+ ratings < 50", async () => {
    mockedRequireAdmin.mockResolvedValueOnce({
      ok: true,
      user: mockAdminSession,
    });

    // 1st query: count of users with >= 10 ratings returns 3
    mockedDbExecute.mockResolvedValueOnce([{ count: 3 }] as unknown as Awaited<
      ReturnType<typeof db.execute>
    >);

    const res = await runTasteValidationAction();
    expect(res.success).toBe(true);
    expect(res.data?.status).toBe("not_enough_data");
    expect(res.data?.usersWithTenRatingsCount).toBe(3);
    expect(res.data?.qualifyingPairsCount).toBe(0);
    if (res.data?.status === "not_enough_data") {
      expect(res.data.reason).toContain("Fewer than 50 eligible users");
    }
  });

  it("enforces in-memory rate-limiting cooldown when invoked twice within 60s", async () => {
    mockedRequireAdmin.mockResolvedValue({
      ok: true,
      user: mockAdminSession,
    });

    mockedDbExecute.mockResolvedValueOnce([{ count: 3 }] as unknown as Awaited<
      ReturnType<typeof db.execute>
    >);

    const res1 = await runTasteValidationAction();
    expect(res1.success).toBe(true);

    // Immediate second call within 60s triggers cooldown
    const res2 = await runTasteValidationAction();
    expect(res2.success).toBe(false);
    expect(res2.error).toContain("Validation was run recently");
  });

  it("asserts JSON.stringify of not_enough_data state contains zero user IDs, usernames, or per-pair rows", async () => {
    mockedRequireAdmin.mockResolvedValueOnce({
      ok: true,
      user: mockAdminSession,
    });

    mockedDbExecute.mockResolvedValueOnce([{ count: 12 }] as unknown as Awaited<
      ReturnType<typeof db.execute>
    >);

    const res = await runTasteValidationAction();
    expect(res.success).toBe(true);
    expect(res.data?.status).toBe("not_enough_data");

    const json = JSON.stringify(res.data);
    expect(json).not.toContain("user-");
    expect(json).not.toContain("admin-");
    expect(json).not.toContain("username");
    expect(json).not.toContain("userId");
    expect(json).not.toContain("user_id");
    expect(json).not.toContain("userAId");
    expect(json).not.toContain("userBId");
    expect(json).not.toContain("pairRows");
    expect(json).not.toContain("ratingsA");
    expect(json).not.toContain("ratingsB");
  });

  it("asserts JSON.stringify of ready state contains zero user IDs, usernames, or per-pair rows", async () => {
    mockedRequireAdmin.mockResolvedValueOnce({
      ok: true,
      user: mockAdminSession,
    });

    // Query 1: users count >= 10
    mockedDbExecute.mockResolvedValueOnce([{ count: 60 }] as unknown as Awaited<
      ReturnType<typeof db.execute>
    >);

    // Query 2: sampled qualifying pairs (200 pairs)
    const mockPairs = [];
    for (let i = 0; i < 200; i++) {
      mockPairs.push({
        user_a_id: `secret-user-a-${i % 20}`,
        user_b_id: `secret-user-b-${(i + 1) % 20}`,
        shared_count: 10,
      });
    }
    mockedDbExecute.mockResolvedValueOnce(
      mockPairs as unknown as Awaited<ReturnType<typeof db.execute>>
    );

    // Query 3: ratings for sampled users
    const mockRatings = [];
    for (let i = 0; i < 20; i++) {
      for (let t = 0; t < 10; t++) {
        mockRatings.push({
          user_id: `secret-user-a-${i}`,
          title_id: `secret-title-${t}`,
          verdict: (t % 4) + 1,
        });
        mockRatings.push({
          user_id: `secret-user-b-${i}`,
          title_id: `secret-title-${t}`,
          verdict: (t % 4) + 1,
        });
      }
    }
    mockedDbExecute.mockResolvedValueOnce(
      mockRatings as unknown as Awaited<ReturnType<typeof db.execute>>
    );

    const res = await runTasteValidationAction();
    expect(res.success).toBe(true);
    expect(res.data?.status).toBe("ready");

    const json = JSON.stringify(res.data);
    expect(json).not.toContain("secret-user");
    expect(json).not.toContain("secret-title");
    expect(json).not.toContain("username");
    expect(json).not.toContain("userId");
    expect(json).not.toContain("user_id");
    expect(json).not.toContain("userAId");
    expect(json).not.toContain("userBId");
    expect(json).not.toContain("ratingsA");
    expect(json).not.toContain("ratingsB");
    expect(json).not.toContain("pairRows");
  });
});
