import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { isDevUnpublishedMode } from "./queries";

describe("Catalog Rights Gate & Unpublished Escape Hatch", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("denies unpublished access when DEV_SHOW_UNPUBLISHED is not true", () => {
    vi.stubEnv("DEV_SHOW_UNPUBLISHED", "false");
    vi.stubEnv("NODE_ENV", "development");
    expect(isDevUnpublishedMode()).toBe(false);
  });

  it("denies unpublished access in production mode regardless of env var", () => {
    vi.stubEnv("DEV_SHOW_UNPUBLISHED", "true");
    vi.stubEnv("NODE_ENV", "production");
    expect(isDevUnpublishedMode()).toBe(false);
  });

  it("allows unpublished access only in non-production when DEV_SHOW_UNPUBLISHED is true", () => {
    vi.stubEnv("DEV_SHOW_UNPUBLISHED", "true");
    vi.stubEnv("NODE_ENV", "development");
    expect(isDevUnpublishedMode()).toBe(true);
  });

  it("filters unpublished items in production filter simulation", () => {
    const mockCatalog = [
      { id: "1", title: "Cowboy Bebop", isPublishable: false },
      { id: "2", title: "Public Title", isPublishable: true },
    ];

    const isDev = false;
    const filtered = mockCatalog.filter((item) =>
      isDev ? true : item.isPublishable
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].title).toBe("Public Title");
  });
});
