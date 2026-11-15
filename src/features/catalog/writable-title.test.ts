import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { mockDb } = vi.hoisted(() => {
  const mockDb = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([]),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    onConflictDoUpdate: vi.fn().mockResolvedValue([]),
    onConflictDoNothing: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([]),
  };
  return { mockDb };
});

vi.mock("@/db", () => ({ db: mockDb }));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

vi.mock("@/lib/auth/active-user", () => ({
  requireActiveUser: vi.fn().mockResolvedValue({
    ok: true,
    user: {
      user: { id: "user-123", email: "user@test.com" },
      profile: { id: "user-123", username: "testuser", displayName: "Tester" },
    },
  }),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue({
    success: true,
    remaining: 59,
    reset: new Date(),
  }),
}));

import { assertWritableTitle } from "./queries";
import {
  rateTitleAction,
  removeRatingAction,
} from "@/features/ratings/actions";
import { createReviewAction } from "@/features/reviews/actions";
import {
  setLibraryStatusAction,
  removeFromLibraryAction,
} from "@/features/library/actions";
import { toggleTitleFavoriteAction } from "@/features/catalog/actions";
import {
  addTitleToCollectionAction,
  removeTitleFromCollectionAction,
} from "@/features/collections/actions";
import { shareVerdictToFeedAction } from "@/features/feed/actions";

describe("Publishable Title Guard (assertWritableTitle)", () => {
  const UNPUBLISHED_ID = "11111111-1111-4111-8111-111111111111";
  const RANDOM_UUID = "99999999-9999-4999-8999-999999999999";
  const PUBLISHABLE_ID = "22222222-2222-4222-8222-222222222222";
  const COLLECTION_ID = "33333333-3333-4333-8333-333333333333";

  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("assertWritableTitle returns Title not found for non-existent or unpublishable title", async () => {
    // 1. Missing title
    mockDb.limit.mockResolvedValueOnce([]);
    const resMissing = await assertWritableTitle(RANDOM_UUID);
    expect(resMissing.ok).toBe(false);
    if (!resMissing.ok) {
      expect(resMissing.error).toBe("Title not found.");
    }

    // 2. Unpublishable title in standard/production mode
    vi.stubEnv("DEV_SHOW_UNPUBLISHED", "false");
    vi.stubEnv("NODE_ENV", "production");
    mockDb.limit.mockResolvedValueOnce([]); // query filters by is_publishable = true, so returns empty
    const resUnpub = await assertWritableTitle(UNPUBLISHED_ID);
    expect(resUnpub.ok).toBe(false);
    if (!resUnpub.ok) {
      expect(resUnpub.error).toBe("Title not found.");
    }
  });

  it("assertWritableTitle allows unpublishable title when DEV_SHOW_UNPUBLISHED=true in development", async () => {
    vi.stubEnv("DEV_SHOW_UNPUBLISHED", "true");
    vi.stubEnv("NODE_ENV", "development");

    mockDb.limit.mockResolvedValueOnce([
      { id: UNPUBLISHED_ID, slug: "unpub-title" },
    ]);
    const res = await assertWritableTitle(UNPUBLISHED_ID);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.title.slug).toBe("unpub-title");
    }
  });

  it("assertWritableTitle returns title when publishable", async () => {
    mockDb.limit.mockResolvedValueOnce([
      { id: PUBLISHABLE_ID, slug: "public-title" },
    ]);
    const res = await assertWritableTitle(PUBLISHABLE_ID);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.title.id).toBe(PUBLISHABLE_ID);
    }
  });

  describe("Guarded Actions Reject Unpublishable and Non-existent Titles Identically", () => {
    it("rateTitleAction rejects non-publishable ID and random UUID with identical error", async () => {
      // Non-publishable
      mockDb.limit.mockResolvedValueOnce([]);
      const res1 = await rateTitleAction({
        titleId: UNPUBLISHED_ID,
        verdict: 3,
      });
      expect(res1.success).toBe(false);
      expect(res1.error).toBe("Title not found.");

      // Random UUID
      mockDb.limit.mockResolvedValueOnce([]);
      const res2 = await rateTitleAction({ titleId: RANDOM_UUID, verdict: 3 });
      expect(res2.success).toBe(false);
      expect(res2.error).toBe("Title not found.");
    });

    it("createReviewAction rejects non-publishable ID and random UUID with identical error", async () => {
      mockDb.limit.mockResolvedValueOnce([]);
      const res1 = await createReviewAction({
        titleId: UNPUBLISHED_ID,
        body: "A review for an unpublishable title.",
        verdict: 4,
      });
      expect(res1.success).toBe(false);
      expect(res1.error).toBe("Title not found.");

      mockDb.limit.mockResolvedValueOnce([]);
      const res2 = await createReviewAction({
        titleId: RANDOM_UUID,
        body: "A review for a missing title.",
        verdict: 4,
      });
      expect(res2.success).toBe(false);
      expect(res2.error).toBe("Title not found.");
    });

    it("setLibraryStatusAction rejects non-publishable ID and random UUID with identical error", async () => {
      mockDb.limit.mockResolvedValueOnce([]);
      const res1 = await setLibraryStatusAction({
        titleId: UNPUBLISHED_ID,
        status: "watching",
      });
      expect(res1.success).toBe(false);
      expect(res1.error).toBe("Title not found.");

      mockDb.limit.mockResolvedValueOnce([]);
      const res2 = await setLibraryStatusAction({
        titleId: RANDOM_UUID,
        status: "watching",
      });
      expect(res2.success).toBe(false);
      expect(res2.error).toBe("Title not found.");
    });

    it("toggleTitleFavoriteAction rejects non-publishable ID and random UUID when favoriting", async () => {
      // 1. Favoriting unpublishable title (no existing favorite)
      mockDb.limit
        .mockResolvedValueOnce([]) // existing favorite check -> none
        .mockResolvedValueOnce([]); // assertWritableTitle check -> not found
      const res1 = await toggleTitleFavoriteAction({ titleId: UNPUBLISHED_ID });
      expect(res1.success).toBe(false);
      expect(res1.error).toBe("Title not found.");

      // 2. Favoriting random UUID (no existing favorite)
      mockDb.limit
        .mockResolvedValueOnce([]) // existing favorite check -> none
        .mockResolvedValueOnce([]); // assertWritableTitle check -> not found
      const res2 = await toggleTitleFavoriteAction({ titleId: RANDOM_UUID });
      expect(res2.success).toBe(false);
      expect(res2.error).toBe("Title not found.");
    });

    it("addTitleToCollectionAction rejects non-publishable ID and random UUID", async () => {
      mockDb.limit.mockResolvedValueOnce([]); // assertWritableTitle -> not found
      const res1 = await addTitleToCollectionAction({
        collectionId: COLLECTION_ID,
        titleId: UNPUBLISHED_ID,
      });
      expect(res1.success).toBe(false);
      expect(res1.error).toBe("Title not found.");

      mockDb.limit.mockResolvedValueOnce([]); // assertWritableTitle -> not found
      const res2 = await addTitleToCollectionAction({
        collectionId: COLLECTION_ID,
        titleId: RANDOM_UUID,
      });
      expect(res2.success).toBe(false);
      expect(res2.error).toBe("Title not found.");
    });

    it("shareVerdictToFeedAction rejects non-publishable ID and random UUID", async () => {
      mockDb.limit.mockResolvedValueOnce([]); // assertWritableTitle -> not found
      const res1 = await shareVerdictToFeedAction({
        titleId: UNPUBLISHED_ID,
      });
      expect(res1.success).toBe(false);
      expect(res1.error).toBe("Title not found.");

      mockDb.limit.mockResolvedValueOnce([]); // assertWritableTitle -> not found
      const res2 = await shareVerdictToFeedAction({
        titleId: RANDOM_UUID,
      });
      expect(res2.success).toBe(false);
      expect(res2.error).toBe("Title not found.");
    });
  });

  describe("Removals Still Work for Non-publishable Titles", () => {
    it("removeRatingAction removes rating without title publishable check", async () => {
      const res = await removeRatingAction({ titleId: UNPUBLISHED_ID });
      expect(res.success).toBe(true);
      expect(res.data?.removed).toBe(true);
      expect(mockDb.delete).toHaveBeenCalled();
    });

    it("removeFromLibraryAction removes library entry without title publishable check", async () => {
      const res = await removeFromLibraryAction({ titleId: UNPUBLISHED_ID });
      expect(res.success).toBe(true);
      expect(res.data?.removed).toBe(true);
      expect(mockDb.delete).toHaveBeenCalled();
    });

    it("toggleTitleFavoriteAction unfavorites existing favorite even on non-publishable title", async () => {
      // Existing favorite exists -> should delete without assertWritableTitle check
      mockDb.limit
        .mockResolvedValueOnce([{ id: "fav-row-1" }]) // existing favorite
        .mockResolvedValueOnce([{ slug: "unpub-slug" }]); // titleRow for revalidation

      const res = await toggleTitleFavoriteAction({ titleId: UNPUBLISHED_ID });
      expect(res.success).toBe(true);
      expect(res.data?.isFavorite).toBe(false);
      expect(mockDb.delete).toHaveBeenCalled();
    });

    it("removeTitleFromCollectionAction removes item without title publishable check", async () => {
      mockDb.limit.mockResolvedValueOnce([
        {
          id: COLLECTION_ID,
          userId: "user-123",
          coverTitleId: null,
        },
      ]); // collection check

      const res = await removeTitleFromCollectionAction({
        collectionId: COLLECTION_ID,
        titleId: UNPUBLISHED_ID,
      });
      expect(res.success).toBe(true);
      expect(res.data?.removed).toBe(true);
      expect(mockDb.delete).toHaveBeenCalled();
    });
  });
});
