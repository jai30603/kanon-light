import { describe, it, expect } from "vitest";
import {
  createCollectionSchema,
  updateCollectionSchema,
  addTitleToCollectionSchema,
  reorderCollectionItemsSchema,
  shareCollectionSchema,
} from "@/lib/validation/social";

describe("Phase 6: Collections Validation & Business Rules", () => {
  const sampleUuid = "11111111-1111-4111-8111-111111111111";
  const sampleTitleId = "22222222-2222-4222-8222-222222222222";

  it("validates create collection input", () => {
    const valid = createCollectionSchema.safeParse({
      name: "Cyberpunk Masterpieces",
      description: "Best sci-fi and dystopian cyberpunk anime.",
      isPublic: true,
      coverTitleId: sampleTitleId,
    });
    expect(valid.success).toBe(true);
  });

  it("rejects empty or overly long collection names", () => {
    expect(createCollectionSchema.safeParse({ name: "" }).success).toBe(false);
    expect(
      createCollectionSchema.safeParse({
        name: "a".repeat(61),
      }).success
    ).toBe(false);
  });

  it("rejects overly long collection description (>300 chars)", () => {
    expect(
      createCollectionSchema.safeParse({
        name: "Valid Name",
        description: "a".repeat(301),
      }).success
    ).toBe(false);
  });

  it("validates update collection input", () => {
    const res = updateCollectionSchema.safeParse({
      collectionId: sampleUuid,
      name: "Updated Name",
      description: "Updated desc",
      isPublic: false,
    });
    expect(res.success).toBe(true);
  });

  it("validates adding title to collection", () => {
    const res = addTitleToCollectionSchema.safeParse({
      collectionId: sampleUuid,
      titleId: sampleTitleId,
    });
    expect(res.success).toBe(true);
  });

  it("validates reordering collection items array", () => {
    const titleIds = [
      "11111111-1111-4111-8111-111111111111",
      "22222222-2222-4222-8222-222222222222",
      "33333333-3333-4333-8333-333333333333",
    ];
    const res = reorderCollectionItemsSchema.safeParse({
      collectionId: sampleUuid,
      titleIds,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.titleIds.length).toBe(3);
    }
  });

  it("validates share collection schema", () => {
    const res = shareCollectionSchema.safeParse({
      collectionId: sampleUuid,
    });
    expect(res.success).toBe(true);
  });

  it("calculates 24-hour anti-spam cooldown correctly", () => {
    const now = Date.now();
    const twentyHoursAgo = new Date(now - 20 * 60 * 60 * 1000);
    const thirtyHoursAgo = new Date(now - 30 * 60 * 60 * 1000);
    const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);

    const isCooldownActive = (createdAt: Date) => createdAt > oneDayAgo;

    expect(isCooldownActive(twentyHoursAgo)).toBe(true);
    expect(isCooldownActive(thirtyHoursAgo)).toBe(false);
  });
});
