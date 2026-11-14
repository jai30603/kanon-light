import { describe, it, expect } from "vitest";
import {
  appSettingSchemas,
  updateAppSettingSchema,
  DEFAULT_TASTE_CARD_CONFIG,
} from "@/lib/validation/settings";
import { APP_SETTING_KEYS } from "@/db/schema/admin";

describe("taste_card_config Schema and Validation", () => {
  it("includes taste_card_config in APP_SETTING_KEYS allowlist", () => {
    expect(APP_SETTING_KEYS).toContain("taste_card_config");
  });

  it("applies default values when empty object is parsed", () => {
    const result = appSettingSchemas.taste_card_config.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(DEFAULT_TASTE_CARD_CONFIG);
      expect(result.data.enabled).toBe(true);
      expect(result.data.minRatings).toBe(10);
      expect(result.data.publicPageEnabled).toBe(false);
    }
  });

  it("validates boundary values for minRatings (integer 3-100)", () => {
    // Lower bound: exactly 3
    const resLow = appSettingSchemas.taste_card_config.safeParse({
      enabled: false,
      minRatings: 3,
    });
    expect(resLow.success).toBe(true);
    if (resLow.success) {
      expect(resLow.data.minRatings).toBe(3);
    }

    // Upper bound: exactly 100
    const resHigh = appSettingSchemas.taste_card_config.safeParse({
      enabled: true,
      minRatings: 100,
    });
    expect(resHigh.success).toBe(true);
    if (resHigh.success) {
      expect(resHigh.data.minRatings).toBe(100);
    }

    // Below min: 2
    const resBelow = appSettingSchemas.taste_card_config.safeParse({
      enabled: true,
      minRatings: 2,
    });
    expect(resBelow.success).toBe(false);

    // Above max: 101
    const resAbove = appSettingSchemas.taste_card_config.safeParse({
      enabled: true,
      minRatings: 101,
    });
    expect(resAbove.success).toBe(false);

    // Float/decimal: 5.5
    const resFloat = appSettingSchemas.taste_card_config.safeParse({
      enabled: true,
      minRatings: 5.5,
    });
    expect(resFloat.success).toBe(false);
  });

  it("validates through updateAppSettingSchema", () => {
    // Valid update
    const valid = updateAppSettingSchema.safeParse({
      key: "taste_card_config",
      value: { enabled: false, minRatings: 15 },
    });
    expect(valid.success).toBe(true);

    // Invalid update (minRatings out of bounds)
    const invalid = updateAppSettingSchema.safeParse({
      key: "taste_card_config",
      value: { enabled: true, minRatings: 1 },
    });
    expect(invalid.success).toBe(false);
  });

  it("merges partial old stored configs with default fallbacks safely", () => {
    const rawLegacyStored = { enabled: false };
    const parsed =
      appSettingSchemas.taste_card_config.safeParse(rawLegacyStored);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.enabled).toBe(false);
      expect(parsed.data.minRatings).toBe(10); // defaulted
      expect(parsed.data.publicPageEnabled).toBe(false); // defaulted to false
    }
  });

  it("validates publicPageEnabled boolean setting", () => {
    // Explicit true
    const resTrue = appSettingSchemas.taste_card_config.safeParse({
      enabled: true,
      minRatings: 10,
      publicPageEnabled: true,
    });
    expect(resTrue.success).toBe(true);
    if (resTrue.success) {
      expect(resTrue.data.publicPageEnabled).toBe(true);
    }

    // Explicit false
    const resFalse = appSettingSchemas.taste_card_config.safeParse({
      enabled: true,
      minRatings: 10,
      publicPageEnabled: false,
    });
    expect(resFalse.success).toBe(true);
    if (resFalse.success) {
      expect(resFalse.data.publicPageEnabled).toBe(false);
    }

    // Invalid non-boolean value
    const resInvalid = appSettingSchemas.taste_card_config.safeParse({
      enabled: true,
      minRatings: 10,
      publicPageEnabled: "yes",
    });
    expect(resInvalid.success).toBe(false);
  });
});
