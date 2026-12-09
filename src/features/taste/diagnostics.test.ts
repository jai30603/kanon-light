import { describe, it, expect, vi, beforeEach } from "vitest";
import { getTasteDiagnostics } from "./diagnostics";
import { DEFAULT_TASTE_CIRCLE_CONFIG } from "@/lib/validation/settings";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import { db } from "@/db";
import { requireAdmin } from "@/features/admin/auth";

vi.mock("@/features/admin/auth", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedTasteCircleConfigSetting: vi.fn(),
}));

vi.mock("@/db", () => ({
  db: {
    execute: vi.fn(),
  },
}));

describe("Taste Circle Admin Diagnostics (Privacy-Safe Aggregates)", () => {
  const mockedGetConfig = vi.mocked(getCachedTasteCircleConfigSetting);
  const mockedDb = vi.mocked(db);
  const mockedRequireAdmin = vi.mocked(requireAdmin);

  beforeEach(() => {
    vi.clearAllMocks();
    mockedRequireAdmin.mockResolvedValue({
      ok: true,
      user: { id: "admin-1" },
    } as unknown as Awaited<ReturnType<typeof requireAdmin>>);
    mockedGetConfig.mockResolvedValue({
      success: true,
      value: { ...DEFAULT_TASTE_CIRCLE_CONFIG },
    });
  });

  it("refuses a non-admin caller and runs no database query", async () => {
    mockedRequireAdmin.mockResolvedValue({
      ok: false,
      error: "Unauthorized",
    } as unknown as Awaited<ReturnType<typeof requireAdmin>>);

    const result = await getTasteDiagnostics();

    expect(result.status).toBe("error");
    expect(mockedDb.execute).not.toHaveBeenCalled();
    expect(mockedGetConfig).not.toHaveBeenCalled();
  });

  it("returns aggregate statistics with zero user IDs or usernames", async () => {
    // 1. eligible users: 42
    // 2. users at or above gate: 25
    // 3. low variety users: 3
    // 4. cached pairs: 120
    // 5. histogram
    mockedDb.execute
      .mockResolvedValueOnce([{ count: 42 }] as unknown as never)
      .mockResolvedValueOnce([{ count: 25 }] as unknown as never)
      .mockResolvedValueOnce([{ count: 3 }] as unknown as never)
      .mockResolvedValueOnce([{ count: 120 }] as unknown as never)
      .mockResolvedValueOnce([
        { bucket: "60-69", count: 15 },
        { bucket: "70-79", count: 45 },
        { bucket: "80-89", count: 30 },
        { bucket: "90-100", count: 10 },
      ] as unknown as never)
      .mockResolvedValueOnce([{ count: 18 }] as unknown as never);

    const result = await getTasteDiagnostics();

    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.data.eligibleUsersCount).toBe(42);
      expect(result.data.usersAtOrAboveGateCount).toBe(25);
      expect(result.data.lowVarietyUsersCount).toBe(3);
      expect(result.data.cachedPairsCount).toBe(120);
      expect(result.data.usersOptedInToMatchNotificationsCount).toBe(18);

      // Verify all 10 standard histogram buckets are present
      expect(result.data.histogram).toHaveLength(10);
      expect(result.data.histogram[0]).toEqual({ bucket: "0-9", count: 0 });
      expect(result.data.histogram[6]).toEqual({ bucket: "60-69", count: 15 });
      expect(result.data.histogram[7]).toEqual({ bucket: "70-79", count: 45 });
      expect(result.data.histogram[8]).toEqual({ bucket: "80-89", count: 30 });
      expect(result.data.histogram[9]).toEqual({ bucket: "90-100", count: 10 });

      // Privacy checks: confirm no user identifiers or ratings exist anywhere in the output
      const raw = JSON.stringify(result);
      expect(raw).not.toContain("username");
      expect(raw).not.toContain("userId");
      expect(raw).not.toContain("user_id");
      expect(raw).not.toContain("candidate_id");
      expect(raw).not.toContain("rating");
      expect(raw).not.toContain("verdict");
    }
  });

  it("fails soft with migration_not_applied status and logs error when tables are missing", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    mockedDb.execute.mockRejectedValueOnce(
      new Error('relation "taste_pair_cache" does not exist')
    );

    const result = await getTasteDiagnostics();

    expect(result.status).toBe("migration_not_applied");
    if (result.status === "migration_not_applied") {
      expect(result.message).toContain(
        "Taste Circle database tables or columns are not yet applied"
      );
    }
    expect(consoleErrorSpy).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});
