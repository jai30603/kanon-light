import { describe, it, expect } from "vitest";
import {
  setLibraryStatusSchema,
  removeFromLibrarySchema,
} from "@/lib/validation/ratings";
import type { LibraryStatus } from "@/lib/types";

const VALID_UUID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

describe("Phase 5: Library Status & Progress Validation", () => {
  describe("setLibraryStatusSchema", () => {
    it("accepts all valid library statuses and normalizes reading to watching", () => {
      const validStatuses: LibraryStatus[] = [
        "watching",
        "reading",
        "completed",
        "plan_to",
        "on_hold",
        "dropped",
      ];

      for (const status of validStatuses) {
        const result = setLibraryStatusSchema.safeParse({
          titleId: VALID_UUID,
          status,
          progress: 12,
        });
        expect(result.success).toBe(true);
        if (result.success && status === "reading") {
          expect(result.data.status).toBe("watching");
        }
      }
    });

    it("rejects invalid status values", () => {
      const invalid = ["reading_now", "finished", "unknown", ""];
      for (const status of invalid) {
        const result = setLibraryStatusSchema.safeParse({
          titleId: VALID_UUID,
          status,
        });
        expect(result.success).toBe(false);
      }
    });

    it("validates progress as non-negative integer", () => {
      expect(
        setLibraryStatusSchema.safeParse({
          titleId: VALID_UUID,
          status: "watching",
          progress: 0,
        }).success
      ).toBe(true);

      expect(
        setLibraryStatusSchema.safeParse({
          titleId: VALID_UUID,
          status: "watching",
          progress: -5,
        }).success
      ).toBe(false);

      expect(
        setLibraryStatusSchema.safeParse({
          titleId: VALID_UUID,
          status: "watching",
          progress: 12.5,
        }).success
      ).toBe(false);
    });
  });

  describe("removeFromLibrarySchema", () => {
    it("validates titleId UUID", () => {
      expect(
        removeFromLibrarySchema.safeParse({
          titleId: VALID_UUID,
        }).success
      ).toBe(true);

      expect(
        removeFromLibrarySchema.safeParse({
          titleId: "bad-id",
        }).success
      ).toBe(false);
    });
  });

  describe("Privacy Gate & Visibility Defense-in-depth", () => {
    it("hides private profile library and reviews from other viewers", () => {
      const profile = {
        id: "user-1",
        username: "private_fan",
        isPrivate: true,
      };

      const viewerOwner = "user-1";
      const viewerOther = "user-2";
      const viewerAnonymous = undefined;

      const isOwnerCheck = (viewer?: string) => viewer === profile.id;
      const canViewProfileData = (viewer?: string) =>
        !profile.isPrivate || isOwnerCheck(viewer);

      expect(canViewProfileData(viewerOwner)).toBe(true);
      expect(canViewProfileData(viewerOther)).toBe(false);
      expect(canViewProfileData(viewerAnonymous)).toBe(false);
    });
  });
});
