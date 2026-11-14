import { describe, it, expect } from "vitest";
import {
  usernameSchema,
  emailSchema,
  passwordSchema,
  signupSchema,
  resetPasswordSchema,
  changePasswordSchema,
  deleteAccountSchema,
  updateProfileSchema,
  RESERVED_USERNAMES,
} from "./auth";

describe("Auth Validation Schemas", () => {
  describe("Username validation", () => {
    it("should accept valid usernames", () => {
      const validUsernames = [
        "alex",
        "user_123",
        "kanon_fan",
        "anime99",
        "dev_2026",
      ];
      for (const username of validUsernames) {
        const result = usernameSchema.safeParse(username);
        expect(result.success).toBe(true);
      }
    });

    it("should reject usernames shorter than 3 characters", () => {
      const result = usernameSchema.safeParse("ab");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          "at least 3 characters"
        );
      }
    });

    it("should reject usernames longer than 20 characters", () => {
      const result = usernameSchema.safeParse(
        "a_very_long_username_exceeding_twenty"
      );
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          "cannot exceed 20 characters"
        );
      }
    });

    it("should reject usernames with invalid characters (spaces, dashes, symbols)", () => {
      const invalid = ["user-name", "user name", "user@name", "user!"];
      for (const u of invalid) {
        const result = usernameSchema.safeParse(u);
        expect(result.success).toBe(false);
      }
    });

    it("should reject all reserved usernames", () => {
      for (const reserved of RESERVED_USERNAMES) {
        const result = usernameSchema.safeParse(reserved);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.issues[0]?.message).toContain("reserved");
        }
      }
    });
  });

  describe("Email and Password validation", () => {
    it("should validate emails correctly", () => {
      expect(emailSchema.safeParse("fan@example.com").success).toBe(true);
      expect(emailSchema.safeParse("notanemail").success).toBe(false);
      expect(emailSchema.safeParse("").success).toBe(false);
    });

    it("should enforce minimum 8 characters for passwords", () => {
      expect(passwordSchema.safeParse("12345678").success).toBe(true);
      expect(passwordSchema.safeParse("short1").success).toBe(false);
    });
  });

  describe("Signup schema", () => {
    it("should require agreeing to terms", () => {
      const invalid = signupSchema.safeParse({
        email: "fan@example.com",
        username: "good_username",
        password: "password123",
        acceptTerms: false,
      });
      expect(invalid.success).toBe(false);

      const valid = signupSchema.safeParse({
        email: "fan@example.com",
        username: "good_username",
        password: "password123",
        acceptTerms: true,
      });
      expect(valid.success).toBe(true);
    });
  });

  describe("Password match schemas", () => {
    it("should validate password matching on reset", () => {
      const match = resetPasswordSchema.safeParse({
        password: "newpassword123",
        confirmPassword: "newpassword123",
      });
      expect(match.success).toBe(true);

      const mismatch = resetPasswordSchema.safeParse({
        password: "newpassword123",
        confirmPassword: "differentpassword",
      });
      expect(mismatch.success).toBe(false);
    });

    it("should validate change password schema", () => {
      const valid = changePasswordSchema.safeParse({
        currentPassword: "oldpassword123",
        newPassword: "newpassword123",
        confirmNewPassword: "newpassword123",
      });
      expect(valid.success).toBe(true);
    });
  });

  describe("Delete Account schema", () => {
    it("should validate presence of confirmation username and password", () => {
      expect(
        deleteAccountSchema.safeParse({
          usernameConfirmation: "my_user",
          password: "mypassword",
        }).success
      ).toBe(true);

      expect(
        deleteAccountSchema.safeParse({
          usernameConfirmation: "",
          password: "mypassword",
        }).success
      ).toBe(false);
    });
  });

  describe("Update Profile schema", () => {
    it("should accept valid avatar color tokens", () => {
      const result = updateProfileSchema.safeParse({
        displayName: "Valid User",
        bio: "Just a bio",
        avatarColor: "text-cyan",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.avatarColor).toBe("text-cyan");
      }
    });

    it("should accept legacy 'text-brand-orange' and transform it to 'text-primary'", () => {
      const result = updateProfileSchema.safeParse({
        displayName: "Legacy User",
        bio: "Legacy profile",
        avatarColor: "text-brand-orange",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.avatarColor).toBe("text-primary");
      }
    });

    it("should reject completely invalid avatar color tokens", () => {
      const result = updateProfileSchema.safeParse({
        displayName: "Bad User",
        bio: "Bio",
        avatarColor: "text-neon-invalid",
      });
      expect(result.success).toBe(false);
    });
  });
});
