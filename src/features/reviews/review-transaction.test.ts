import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockTx, mockDb } = vi.hoisted(() => {
  const mockTx = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([]),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    onConflictDoUpdate: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([{ id: "review-test-id" }]),
  };

  const mockDb = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([{ id: "title-1", slug: "valid-slug" }]),
    transaction: vi.fn(
      async (callback: (tx: typeof mockTx) => Promise<unknown>) => {
        return await callback(mockTx);
      }
    ),
  };

  return { mockTx, mockDb };
});

vi.mock("@/db", () => ({ db: mockDb }));

const mockRevalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) =>
    mockRevalidatePath(path, type),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

vi.mock("@/lib/auth/active-user", () => ({
  requireActiveUser: vi.fn().mockResolvedValue({
    ok: true,
    user: {
      user: { id: "user-1", email: "user@test.com" },
      profile: {
        id: "user-1",
        username: "animereviewer",
        displayName: "Reviewer",
      },
    },
  }),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue({
    success: true,
    remaining: 19,
    reset: new Date(),
  }),
}));

vi.mock("@/features/catalog/queries", () => ({
  assertWritableTitle: vi.fn().mockResolvedValue({
    ok: true,
    title: { id: "title-1", slug: "valid-slug" },
  }),
}));

import { createReviewAction } from "./actions";

describe("Review Creation Transaction Atomicity (createReviewAction)", () => {
  const VALID_TITLE_ID = "11111111-1111-4111-8111-111111111111";

  beforeEach(() => {
    vi.clearAllMocks();
    mockTx.limit.mockResolvedValue([]);
    mockTx.returning.mockResolvedValue([{ id: "review-test-id" }]);
  });

  it("success writes rating, review, and feed post inside single transaction", async () => {
    const res = await createReviewAction({
      titleId: VALID_TITLE_ID,
      body: "A wonderful masterpiece of visual art and narrative.",
      verdict: 4,
      shareToFeed: true,
    });

    expect(res.success).toBe(true);
    expect(res.data?.reviewId).toBe("review-test-id");
    expect(res.data?.verdict).toBe(4);
    expect(res.data?.sharedToFeed).toBe(true);

    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
    expect(mockTx.insert).toHaveBeenCalled();
  });

  it("failure injected in review step aborts transaction and returns error", async () => {
    // Review insertion fails inside transaction
    mockTx.returning.mockRejectedValueOnce(
      new Error("DB unique constraint violation on review")
    );

    const res = await createReviewAction({
      titleId: VALID_TITLE_ID,
      body: "Failing review text.",
      verdict: 4,
      shareToFeed: true,
    });

    expect(res.success).toBe(false);
    expect(res.error).toBe("Failed to publish review. Please try again.");
    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
  });

  it("failure injected in timeline post step aborts transaction and returns error", async () => {
    mockTx.returning.mockResolvedValueOnce([{ id: "review-test-id" }]);
    mockTx.limit
      .mockResolvedValueOnce([]) // existing rating query -> null
      .mockResolvedValueOnce([]); // existing post query -> null

    // Post insert rejects
    mockTx.values.mockImplementationOnce(() => {
      // rating values
      return { onConflictDoUpdate: () => Promise.resolve([]) };
    });
    mockTx.values.mockImplementationOnce(() => {
      // review values
      return {
        onConflictDoUpdate: () => ({
          returning: () => Promise.resolve([{ id: "review-test-id" }]),
        }),
      };
    });
    mockTx.values.mockImplementationOnce(() => {
      // post values throws error
      throw new Error("Post insertion network failure");
    });

    const res = await createReviewAction({
      titleId: VALID_TITLE_ID,
      body: "Review with post failure.",
      verdict: 3,
      shareToFeed: true,
    });

    expect(res.success).toBe(false);
    expect(res.error).toBe("Failed to publish review. Please try again.");
  });

  it("side-effect failure (revalidation) after commit does not roll back or fail action", async () => {
    mockRevalidatePath.mockImplementationOnce(() => {
      throw new Error("Cache service unreachable");
    });

    const res = await createReviewAction({
      titleId: VALID_TITLE_ID,
      body: "Valid review with cache glitch.",
      verdict: 4,
      shareToFeed: false,
    });

    expect(res.success).toBe(true);
    expect(res.data?.reviewId).toBe("review-test-id");
  });
});
