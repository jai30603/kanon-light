import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  clampLimit,
  canViewTargetLibraryVerdicts,
  getTasteCompareData,
} from "./compare";
import { db } from "@/db";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";

vi.mock("@/db", () => ({
  db: {
    select: vi.fn(),
    execute: vi.fn(),
  },
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedTasteCircleConfigSetting: vi.fn(),
}));

describe("Taste Compare Helpers & Query Logic", () => {
  describe("clampLimit", () => {
    it("returns default value when input is null, undefined, or NaN", () => {
      expect(clampLimit(undefined, 10, 50)).toBe(10);
      expect(clampLimit(null, 10, 50)).toBe(10);
      expect(clampLimit("abc", 10, 50)).toBe(10);
    });

    it("clamps numbers below minimum (10) to default (10)", () => {
      expect(clampLimit(2, 10, 50)).toBe(10);
      expect(clampLimit(-5, 10, 50)).toBe(10);
    });

    it("clamps numbers above maximum (50) to max (50)", () => {
      expect(clampLimit(100, 10, 50)).toBe(50);
      expect(clampLimit(51, 10, 50)).toBe(50);
    });

    it("allows valid values between 10 and 50", () => {
      expect(clampLimit(20, 10, 50)).toBe(20);
      expect(clampLimit(30, 10, 50)).toBe(30);
      expect(clampLimit("40", 10, 50)).toBe(40);
    });
  });

  describe("canViewTargetLibraryVerdicts", () => {
    it("allows viewing for public target profiles", () => {
      expect(
        canViewTargetLibraryVerdicts({
          targetIsPrivate: false,
          isAcceptedFollower: false,
        })
      ).toBe(true);
    });

    it("allows viewing for profile owner", () => {
      expect(
        canViewTargetLibraryVerdicts({
          targetIsPrivate: true,
          isAcceptedFollower: false,
          isOwner: true,
        })
      ).toBe(true);
    });

    it("allows viewing for accepted followers of private profiles", () => {
      expect(
        canViewTargetLibraryVerdicts({
          targetIsPrivate: true,
          isAcceptedFollower: true,
        })
      ).toBe(true);
    });

    it("allows viewing for admins viewing private profiles", () => {
      expect(
        canViewTargetLibraryVerdicts({
          targetIsPrivate: true,
          isAcceptedFollower: false,
          viewerIsAdmin: true,
        })
      ).toBe(true);
    });

    it("denies viewing for non-followers of private profiles", () => {
      expect(
        canViewTargetLibraryVerdicts({
          targetIsPrivate: true,
          isAcceptedFollower: false,
          isOwner: false,
          viewerIsAdmin: false,
        })
      ).toBe(false);
    });
  });

  describe("getTasteCompareData Invariants", () => {
    const mockConfig = {
      value: {
        enabled: true,
        gateRatings: 5,
        goalRatings: 10,
        minShared: 5,
        minTypeShared: 3,
        minMatchPercent: 70,
        cacheMinutes: 15,
        baselinePercent: 65,
        rankingK: 5,
      },
    };

    beforeEach(() => {
      vi.clearAllMocks();
      vi.mocked(getCachedTasteCircleConfigSetting).mockResolvedValue(
        mockConfig as never
      );
    });

    it("returns null if Taste Circle is disabled globally", async () => {
      vi.mocked(getCachedTasteCircleConfigSetting).mockResolvedValueOnce({
        value: { ...mockConfig.value, enabled: false },
      } as never);

      const res = await getTasteCompareData("viewer-1", "target_user");
      expect(res).toBeNull();
    });

    it("returns null if viewer is not found or opted out", async () => {
      vi.mocked(db.select).mockReturnValueOnce({
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve([]),
          }),
        }),
      } as never);

      const res = await getTasteCompareData("viewer-1", "target_user");
      expect(res).toBeNull();
    });
  });
});
