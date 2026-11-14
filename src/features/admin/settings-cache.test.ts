import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  SEO_INDEXING_CACHE_TAG,
  PERMALINK_PAGES_CACHE_TAG,
  TASTE_CARD_CONFIG_CACHE_TAG,
  getCachedSeoIndexingSetting,
  getCachedPermalinkPagesSetting,
  getCachedTasteCardConfigSetting,
} from "./settings-query";

// Mock next/cache
const mockRevalidateTag = vi.fn();
const mockRevalidatePath = vi.fn();

vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => mockRevalidateTag(...args),
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}));

// Mock requireAdmin
vi.mock("@/features/admin/auth", () => ({
  requireAdmin: vi.fn().mockResolvedValue({
    ok: true,
    user: { user: { id: "admin-uuid-123" } },
  }),
}));

// Mock database
const mockOnConflictDoUpdate = vi.fn().mockResolvedValue([]);
const mockValues = vi.fn().mockReturnValue({
  onConflictDoUpdate: mockOnConflictDoUpdate,
});
const mockInsert = vi.fn().mockReturnValue({
  values: mockValues,
});

vi.mock("@/db", () => ({
  db: {
    insert: (...args: unknown[]) => mockInsert(...args),
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([{ value: { enabled: true } }]),
        }),
      }),
    }),
  },
}));

describe("Settings Cache & Revalidation Invariants", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exports the expected SEO indexing cache tag", () => {
    expect(SEO_INDEXING_CACHE_TAG).toBe("app-setting-seo-indexing");
  });

  it("getCachedSeoIndexingSetting returns the expected result", async () => {
    const result = await getCachedSeoIndexingSetting();
    expect(result.success).toBe(true);
    expect(result.value).toEqual({ enabled: true });
  });

  it("updateAppSettingAction invalidates the cache tag and routes when seo_indexing_enabled changes", async () => {
    const { updateAppSettingAction } = await import("./settings");

    const res = await updateAppSettingAction({
      key: "seo_indexing_enabled",
      value: { enabled: false },
    });

    expect(res.success).toBe(true);
    expect(mockRevalidateTag).toHaveBeenCalledWith(
      "app-setting-seo-indexing",
      "max"
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/robots.txt");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/sitemap.xml");
  });

  it("exports the expected permalink pages cache tag", () => {
    expect(PERMALINK_PAGES_CACHE_TAG).toBe("app-setting-permalink-pages");
  });

  it("getCachedPermalinkPagesSetting returns the expected result", async () => {
    const result = await getCachedPermalinkPagesSetting();
    expect(result.success).toBe(true);
    expect(result.value).toEqual({ enabled: true });
  });

  it("updateAppSettingAction invalidates the permalink tag and sitemap when permalink_pages_enabled changes", async () => {
    const { updateAppSettingAction } = await import("./settings");

    const res = await updateAppSettingAction({
      key: "permalink_pages_enabled",
      value: { enabled: false },
    });

    expect(res.success).toBe(true);
    expect(mockRevalidateTag).toHaveBeenCalledWith(
      "app-setting-permalink-pages",
      "max"
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/sitemap.xml");
  });

  it("updateAppSettingAction does not call SEO tag invalidation for non-SEO settings", async () => {
    const { updateAppSettingAction } = await import("./settings");

    const res = await updateAppSettingAction({
      key: "comments_enabled",
      value: { enabled: true },
    });

    expect(res.success).toBe(true);
    expect(mockRevalidateTag).not.toHaveBeenCalled();
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin");
  });

  it("exports the expected taste card cache tag and invalidates /card route", async () => {
    expect(TASTE_CARD_CONFIG_CACHE_TAG).toBe("app-setting-taste-card-config");

    const cached = await getCachedTasteCardConfigSetting();
    expect(cached.success).toBe(true);

    const { updateAppSettingAction } = await import("./settings");
    const res = await updateAppSettingAction({
      key: "taste_card_config",
      value: { enabled: false, minRatings: 10 },
    });

    expect(res.success).toBe(true);
    expect(mockRevalidateTag).toHaveBeenCalledWith(
      "app-setting-taste-card-config",
      "max"
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/card");
  });
});
