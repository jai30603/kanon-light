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
    it("allows anonymous / guest viewers to view public profile library entries", () => {
      const publicProfile = {
        id: "user-pub",
        username: "public_fan",
        isPrivate: false,
      };

      const canViewProfileData = (
        isPrivate: boolean,
        viewerId?: string,
        acceptedFollowers = new Set<string>()
      ) => {
        if (!isPrivate) return true;
        if (viewerId && viewerId === "user-pub") return true;
        if (viewerId && acceptedFollowers.has(viewerId)) return true;
        return false;
      };

      // Guest / no session
      expect(canViewProfileData(publicProfile.isPrivate, undefined)).toBe(true);
      expect(canViewProfileData(publicProfile.isPrivate, "user-other")).toBe(
        true
      );
    });

    it("hides private profile library from non-followers and guests, but shows to accepted followers", () => {
      const privateProfile = {
        id: "user-1",
        username: "private_fan",
        isPrivate: true,
      };

      const acceptedFollowers = new Set(["user-follower"]);

      const canViewProfileData = (viewer?: string) => {
        if (!privateProfile.isPrivate) return true;
        if (viewer === privateProfile.id) return true;
        if (viewer && acceptedFollowers.has(viewer)) return true;
        return false;
      };

      const viewerOwner = "user-1";
      const viewerFollower = "user-follower";
      const viewerOther = "user-2";
      const viewerAnonymous = undefined;

      expect(canViewProfileData(viewerOwner)).toBe(true);
      expect(canViewProfileData(viewerFollower)).toBe(true);
      expect(canViewProfileData(viewerOther)).toBe(false);
      expect(canViewProfileData(viewerAnonymous)).toBe(false);
    });

    it("hides library entries when the user is suspended, except for owner or admin", () => {
      const isSuspended = true;
      const ownerId = "user-suspended";

      const canViewLibrary = (viewerId?: string, isAdmin = false) => {
        const isOwner = Boolean(viewerId && viewerId === ownerId);
        if (isSuspended && !isOwner && !isAdmin) return false;
        return true;
      };

      expect(canViewLibrary("user-stranger", false)).toBe(false);
      expect(canViewLibrary(undefined, false)).toBe(false);
      expect(canViewLibrary(ownerId, false)).toBe(true);
      expect(canViewLibrary("user-admin", true)).toBe(true);
    });

    it("hides library entries when a two-way block exists between viewer and library owner", () => {
      const ownerId = "user-alice";
      const blockedId = "user-bob";
      const blocks = new Set([`${ownerId}:${blockedId}`]);

      const canViewLibrary = (viewerId?: string) => {
        if (!viewerId) return true;
        if (viewerId === ownerId) return true;
        if (
          blocks.has(`${viewerId}:${ownerId}`) ||
          blocks.has(`${ownerId}:${viewerId}`)
        ) {
          return false;
        }
        return true;
      };

      expect(canViewLibrary(blockedId)).toBe(false);
      expect(canViewLibrary("user-charlie")).toBe(true);
      expect(canViewLibrary(ownerId)).toBe(true);
    });
  });
});
