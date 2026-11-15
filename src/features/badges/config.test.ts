import { describe, it, expect } from "vitest";
import {
  badgesConfigSchema,
  DEFAULT_BADGES_CONFIG,
} from "@/lib/validation/settings";
import { BADGE_DEFINITIONS, BADGE_KEYS } from "./definitions";
import { BADGES_CONFIG_CACHE_TAG } from "@/features/admin/settings-query";

describe("Badges Definitions", () => {
  it("defines exactly 7 canonical badges", () => {
    expect(BADGE_KEYS).toHaveLength(7);
    expect(BADGE_KEYS).toEqual([
      "first_verdict",
      "first_review",
      "reviewer",
      "collection_starter",
      "news_scout",
      "news_contributor",
      "founding_member",
    ]);
  });

  it("has valid registry entries for all keys", () => {
    for (const key of BADGE_KEYS) {
      const def = BADGE_DEFINITIONS[key];
      expect(def).toBeDefined();
      expect(def.key).toBe(key);
      expect(typeof def.name).toBe("string");
      expect(def.name.length).toBeGreaterThan(0);
      expect(typeof def.description).toBe("string");
      expect(def.description.length).toBeGreaterThan(0);
      expect([
        "Award",
        "Medal",
        "Trophy",
        "Sparkles",
        "Star",
        "Crown",
        "Flame",
        "ShieldCheck",
      ]).toContain(def.icon);
      expect([
        "ratings",
        "reviews",
        "catalog",
        "community",
        "founding",
      ]).toContain(def.category);
      expect(def.ruleVersion).toBe(1);
    }
  });
});

describe("Badges Config Validation Schema", () => {
  it("has default values matching DEFAULT_BADGES_CONFIG", () => {
    const parsed = badgesConfigSchema.parse({});
    expect(parsed).toEqual(DEFAULT_BADGES_CONFIG);
    expect(parsed.enabled).toBe(false);
    expect(parsed.disabledKeys).toEqual([]);
    expect(parsed.foundingCutoff).toBeNull();
  });

  it("filters out unknown keys in disabledKeys", () => {
    const raw = {
      enabled: true,
      disabledKeys: [
        "first_verdict",
        "unknown_badge",
        "invalid_key",
        "reviewer",
      ],
      foundingCutoff: null,
    };
    const parsed = badgesConfigSchema.parse(raw);
    expect(parsed.disabledKeys).toEqual(["first_verdict", "reviewer"]);
  });

  it("accepts valid ISO date strings for foundingCutoff", () => {
    const validIso = "2026-01-01T00:00:00.000Z";
    const parsed = badgesConfigSchema.parse({
      foundingCutoff: validIso,
    });
    expect(parsed.foundingCutoff).toBe(validIso);

    const validDateOnly = "2026-01-01";
    const parsedDateOnly = badgesConfigSchema.parse({
      foundingCutoff: validDateOnly,
    });
    expect(parsedDateOnly.foundingCutoff).toBe(validDateOnly);
  });

  it("rejects invalid date strings for foundingCutoff", () => {
    const res = badgesConfigSchema.safeParse({
      foundingCutoff: "not-a-valid-date",
    });
    expect(res.success).toBe(false);
  });

  it("accepts null for foundingCutoff", () => {
    const parsed = badgesConfigSchema.parse({
      foundingCutoff: null,
    });
    expect(parsed.foundingCutoff).toBeNull();
  });
});

describe("getCachedBadgesConfigSetting", () => {
  it("exposes BADGES_CONFIG_CACHE_TAG", () => {
    expect(BADGES_CONFIG_CACHE_TAG).toBe("app-setting-badges-config");
  });
});
