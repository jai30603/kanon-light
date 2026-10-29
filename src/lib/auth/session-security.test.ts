import { describe, it, expect } from "vitest";
import { sanitizeNextUrl, sanitizeNextParam } from "../utils";
import { updateProfileSchema, deleteAccountSchema } from "../validation/auth";

describe("Session Security & Redirect Validation", () => {
  describe("sanitizeNextParam & sanitizeNextUrl", () => {
    it("should accept valid internal paths", () => {
      expect(sanitizeNextParam("/settings")).toBe("/settings");
      expect(sanitizeNextParam("/library")).toBe("/library");
      expect(sanitizeNextParam("/u/testuser")).toBe("/u/testuser");
      expect(sanitizeNextParam("/title/frieren?tab=reviews")).toBe(
        "/title/frieren?tab=reviews"
      );
    });

    it("should reject protocol-relative URLs (// and /\\)", () => {
      expect(sanitizeNextParam("//evil.com")).toBe("/");
      expect(sanitizeNextParam("//evil.com/phish")).toBe("/");
      expect(sanitizeNextParam("/\\evil.com")).toBe("/");
      expect(sanitizeNextParam("/\\evil.com/something")).toBe("/");
    });

    it("should reject external URLs with schemes (https:, http:, javascript:, data:)", () => {
      expect(sanitizeNextParam("https://evil.com")).toBe("/");
      expect(sanitizeNextParam("http://evil.com/phish")).toBe("/");
      expect(sanitizeNextParam("javascript:alert(1)")).toBe("/");
      expect(sanitizeNextParam("data:text/html,evil")).toBe("/");
    });

    it("should reject paths with backslashes or invalid control characters", () => {
      expect(sanitizeNextParam("/settings\\evil")).toBe("/");
      expect(sanitizeNextParam("/settings\r\nevil")).toBe("/");
      expect(sanitizeNextParam("/profile\0evil")).toBe("/");
    });

    it("should reject URL-encoded bypass variants (%2F%2F, %5C)", () => {
      expect(sanitizeNextParam("%2F%2Fevil.com")).toBe("/");
      expect(sanitizeNextParam("/%2Fevil.com")).toBe("/");
      expect(sanitizeNextParam("%5Cevil.com")).toBe("/");
      expect(sanitizeNextParam("/%5Cevil.com")).toBe("/");
      expect(sanitizeNextParam("/safe%5Cevil")).toBe("/");
    });

    it("should fallback to / for null, undefined or empty strings", () => {
      expect(sanitizeNextParam(null)).toBe("/");
      expect(sanitizeNextParam(undefined)).toBe("/");
      expect(sanitizeNextParam("")).toBe("/");
      expect(sanitizeNextParam("   ")).toBe("/");
      expect(sanitizeNextUrl(null)).toBe("/");
      expect(sanitizeNextUrl("//evil.com")).toBe("/");
      expect(sanitizeNextUrl("/valid")).toBe("/valid");
    });
  });

  describe("Profile and Account schema security", () => {
    it("should not allow client-supplied userId fields in schemas", () => {
      const parsed = updateProfileSchema.safeParse({
        displayName: "Valid Name",
        bio: "Valid Bio",
        avatarColor: "text-primary",
        userId: "malicious-user-id", // should be ignored by schema
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect("userId" in parsed.data).toBe(false);
      }
    });

    it("should validate delete account confirmation without relying on client userId", () => {
      const parsed = deleteAccountSchema.safeParse({
        usernameConfirmation: "kanon_fan",
        password: "secretpassword123",
      });
      expect(parsed.success).toBe(true);
    });
  });
});
