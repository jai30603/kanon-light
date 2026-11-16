import { describe, it, expect } from "vitest";
import {
  academyConfigSchema,
  DEFAULT_ACADEMY_CONFIG,
} from "@/lib/validation/settings";
import { ACADEMY_CONFIG_CACHE_TAG } from "@/features/admin/settings-query";

describe("Academy Config Validation Schema", () => {
  it("has default values matching DEFAULT_ACADEMY_CONFIG", () => {
    const parsed = academyConfigSchema.parse({});
    expect(parsed).toEqual(DEFAULT_ACADEMY_CONFIG);
    expect(parsed.enabled).toBe(false);
  });

  it("accepts enabled boolean flag", () => {
    const parsed = academyConfigSchema.parse({ enabled: true });
    expect(parsed.enabled).toBe(true);
  });

  it("rejects non-boolean enabled values", () => {
    const res = academyConfigSchema.safeParse({ enabled: "true" });
    expect(res.success).toBe(false);
  });
});

describe("getCachedAcademyConfigSetting", () => {
  it("exposes ACADEMY_CONFIG_CACHE_TAG", () => {
    expect(ACADEMY_CONFIG_CACHE_TAG).toBe("app-setting-academy-config");
  });
});
