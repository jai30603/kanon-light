import { describe, it, expect } from "vitest";
import { sanitizeNextUrl } from "../utils";
import { updateProfileSchema, deleteAccountSchema } from "../validation/auth";

describe("Session Security & Redirect Validation", () => {
  describe("sanitizeNextUrl", () => {
    it("should accept valid internal paths", () => {
      expect(sanitizeNextUrl("/settings")).toBe("/settings");
      expect(sanitizeNextUrl("/library")).toBe("/library");
      expect(sanitizeNextUrl("/u/testuser")).toBe("/u/testuser");
      expect(sanitizeNextUrl("/title/frieren?tab=reviews")).toBe(
        "/title/frieren?tab=reviews"
      );
    });

    it("should reject protocol-relative URLs (//)", () => {
      expect(sanitizeNextUrl("//attacker.com")).toBe("/");
      expect(sanitizeNextUrl("//attacker.com/evil")).toBe("/");
      expect(sanitizeNextUrl("/\\attacker.com")).toBe("/");
    });

    it("should reject external URLs with schemes", () => {
      expect(sanitizeNextUrl("https://evil.com")).toBe("/");
      expect(sanitizeNextUrl("http://evil.com/phish")).toBe("/");
      expect(sanitizeNextUrl("javascript:alert(1)")).toBe("/");
      expect(sanitizeNextUrl("data:text/html,evil")).toBe("/");
    });

    it("should reject paths with backslashes or invalid control characters", () => {
      expect(sanitizeNextUrl("/settings\\evil")).toBe("/");
      expect(sanitizeNextUrl("/settings\r\nevil")).toBe("/");
    });

    it("should fallback to / for null, undefined or empty strings", () => {
      expect(sanitizeNextUrl(null)).toBe("/");
      expect(sanitizeNextUrl(undefined)).toBe("/");
      expect(sanitizeNextUrl("")).toBe("/");
      expect(sanitizeNextUrl("   ")).toBe("/");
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
