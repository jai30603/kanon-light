import { describe, it, expect } from "vitest";
import { isTasteTwin } from "./twin";
import { appSettingSchemas } from "@/lib/validation/settings";

describe("Taste Twin Pure Rules & Threshold Boundaries (Pure functions)", () => {
  describe("isTasteTwin boundary tests (default thresholds: 85% match, 25 shared)", () => {
    it("returns false when match percent is just under 85% (84% with 25 shared)", () => {
      expect(isTasteTwin({ matchPercent: 84, sharedCount: 25 })).toBe(false);
    });

    it("returns true when match percent is at threshold (85% with 25 shared)", () => {
      expect(isTasteTwin({ matchPercent: 85, sharedCount: 25 })).toBe(true);
    });

    it("returns true when match percent is over threshold (86% with 25 shared)", () => {
      expect(isTasteTwin({ matchPercent: 86, sharedCount: 25 })).toBe(true);
    });

    it("returns false when shared count is just under 25 (85% with 24 shared)", () => {
      expect(isTasteTwin({ matchPercent: 85, sharedCount: 24 })).toBe(false);
    });

    it("returns true when shared count is at threshold (85% with 25 shared)", () => {
      expect(isTasteTwin({ matchPercent: 85, sharedCount: 25 })).toBe(true);
    });

    it("returns true when shared count is over threshold (85% with 26 shared)", () => {
      expect(isTasteTwin({ matchPercent: 85, sharedCount: 26 })).toBe(true);
    });

    it("returns false when matchPercent is null (e.g. below overall minimum)", () => {
      expect(isTasteTwin({ matchPercent: null, sharedCount: 30 })).toBe(false);
    });

    it("returns false when twinEnabled is false even if meeting all criteria", () => {
      expect(
        isTasteTwin({
          matchPercent: 95,
          sharedCount: 50,
          twinEnabled: false,
        })
      ).toBe(false);
    });

    it("respects custom admin thresholds (e.g. testing with min 60% and 10 shared)", () => {
      const customParams = {
        twinEnabled: true,
        twinMinPercent: 60,
        twinMinShared: 10,
      };

      expect(
        isTasteTwin({ ...customParams, matchPercent: 59, sharedCount: 10 })
      ).toBe(false);
      expect(
        isTasteTwin({ ...customParams, matchPercent: 60, sharedCount: 9 })
      ).toBe(false);
      expect(
        isTasteTwin({ ...customParams, matchPercent: 60, sharedCount: 10 })
      ).toBe(true);
      expect(
        isTasteTwin({ ...customParams, matchPercent: 75, sharedCount: 15 })
      ).toBe(true);
    });
  });

  describe("Admin Setting Parity & Backwards Compatibility", () => {
    it("accepts legacy config without twin keys, defaulting twinEnabled: true, twinMinPercent: 85, twinMinShared: 25", () => {
      const legacyStoredValue = {
        enabled: true,
        minShared: 5,
        minTypeShared: 3,
        minMatchPercent: 70,
        gateRatings: 5,
        goalRatings: 10,
        cacheMinutes: 15,
        baselinePercent: 65,
      };

      const parsed =
        appSettingSchemas.taste_circle_config.safeParse(legacyStoredValue);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.twinEnabled).toBe(true);
        expect(parsed.data.twinMinPercent).toBe(85);
        expect(parsed.data.twinMinShared).toBe(25);
      }
    });

    it("enforces bounds validation on twinMinPercent (50 to 100)", () => {
      const underMin = appSettingSchemas.taste_circle_config.safeParse({
        twinMinPercent: 49,
      });
      expect(underMin.success).toBe(false);

      const overMax = appSettingSchemas.taste_circle_config.safeParse({
        twinMinPercent: 101,
      });
      expect(overMax.success).toBe(false);

      const atMin = appSettingSchemas.taste_circle_config.safeParse({
        twinMinPercent: 50,
      });
      expect(atMin.success).toBe(true);

      const atMax = appSettingSchemas.taste_circle_config.safeParse({
        twinMinPercent: 100,
      });
      expect(atMax.success).toBe(true);
    });

    it("enforces bounds validation on twinMinShared (5 to 200)", () => {
      const underMin = appSettingSchemas.taste_circle_config.safeParse({
        twinMinShared: 4,
      });
      expect(underMin.success).toBe(false);

      const overMax = appSettingSchemas.taste_circle_config.safeParse({
        twinMinShared: 201,
      });
      expect(overMax.success).toBe(false);

      const atMin = appSettingSchemas.taste_circle_config.safeParse({
        twinMinShared: 5,
      });
      expect(atMin.success).toBe(true);

      const atMax = appSettingSchemas.taste_circle_config.safeParse({
        twinMinShared: 200,
      });
      expect(atMax.success).toBe(true);
    });
  });
});
