import { describe, it, expect } from "vitest";
import { updatePrivacySchema } from "@/lib/validation/auth";
import { appSettingSchemas } from "@/lib/validation/settings";
import { isProfileIndexable, isCollectionIndexable } from "./rules";

describe("SEO User Opt-Out & Master Switch Validation", () => {
  describe("updatePrivacySchema with searchIndexingOptOut", () => {
    it("accepts valid searchIndexingOptOut boolean values", () => {
      const parsedOptOut = updatePrivacySchema.safeParse({
        searchIndexingOptOut: true,
      });
      expect(parsedOptOut.success).toBe(true);
      if (parsedOptOut.success) {
        expect(parsedOptOut.data.searchIndexingOptOut).toBe(true);
      }

      const parsedOptIn = updatePrivacySchema.safeParse({
        searchIndexingOptOut: false,
      });
      expect(parsedOptIn.success).toBe(true);
      if (parsedOptIn.success) {
        expect(parsedOptIn.data.searchIndexingOptOut).toBe(false);
      }
    });

    it("allows searchIndexingOptOut alongside isPrivate and shareLikesWithFollowers", () => {
      const parsed = updatePrivacySchema.safeParse({
        isPrivate: false,
        shareLikesWithFollowers: true,
        searchIndexingOptOut: true,
      });
      expect(parsed.success).toBe(true);
    });

    it("rejects non-boolean values for searchIndexingOptOut", () => {
      const parsed = updatePrivacySchema.safeParse({
        searchIndexingOptOut: "invalid",
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe("appSettingSchemas.seo_indexing_enabled", () => {
    const schema = appSettingSchemas.seo_indexing_enabled;

    it("accepts valid enabled boolean values", () => {
      expect(schema.safeParse({ enabled: true }).success).toBe(true);
      expect(schema.safeParse({ enabled: false }).success).toBe(true);
    });

    it("rejects non-boolean enabled values", () => {
      expect(schema.safeParse({ enabled: "true" }).success).toBe(false);
      expect(schema.safeParse({}).success).toBe(false);
    });
  });

  describe("Profile & Collection Opt-Out Behavior", () => {
    it("marks profile unindexable when user has opted out", () => {
      expect(
        isProfileIndexable({
          isPrivate: false,
          isSuspended: false,
          searchIndexingOptOut: true,
          hasContent: true,
        })
      ).toBe(false);
    });

    it("private profile remains unindexable regardless of opt-out flag", () => {
      // Even if user hasn't opted out, private accounts must never be indexed
      expect(
        isProfileIndexable({
          isPrivate: true,
          isSuspended: false,
          searchIndexingOptOut: false,
          hasContent: true,
        })
      ).toBe(false);
    });

    it("marks collection unindexable when owner has opted out of indexing", () => {
      expect(
        isCollectionIndexable({
          isPublic: true,
          directoryUnlisted: false,
          adminHiddenFromDirectory: false,
          itemCount: 10,
          owner: {
            isPrivate: false,
            isSuspended: false,
            searchIndexingOptOut: true,
          },
        })
      ).toBe(false);
    });
  });
});
