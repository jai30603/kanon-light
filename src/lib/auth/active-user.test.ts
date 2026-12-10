import { describe, it, expect } from "vitest";
import {
  evaluateUserActiveStatus,
  isSuspensionPathAllowlisted,
  SUSPENSION_ALLOWLISTED_ACTIONS,
  type SuspensionAllowlistedAction,
} from "./active-user";
import { suspendUserSchema } from "@/lib/validation/admin";
import type { CurrentUserSession } from "./get-user";
import type { User } from "@supabase/supabase-js";
import type { Profile } from "@/db/schema";

describe("Active User Guard & Suspension Rules", () => {
  const mockUser = { id: "user-1", email: "user@test.com" } as User;
  const activeProfile: Profile = {
    id: "user-1",
    username: "active_user",
    displayName: "Active User",
    avatarColor: "text-primary",
    bio: null,
    isPrivate: false,
    role: "user",
    isSuspended: false,
    shareLikesWithFollowers: true,
    searchIndexingOptOut: false,
    tasteCircleOptOut: false,
    tasteRatingsChangedAt: new Date(),
    tasteComputedAt: null,
    tasteMatchNotifications: false,
    tasteLastNotifiedAt: null,
    feedSeenAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const suspendedProfile: Profile = {
    ...activeProfile,
    isSuspended: true,
  };

  const activeSession: CurrentUserSession = {
    user: mockUser,
    profile: activeProfile,
  };

  const suspendedSession: CurrentUserSession = {
    user: mockUser,
    profile: suspendedProfile,
  };

  describe("1. evaluateUserActiveStatus Pure Guard", () => {
    it("returns unauthenticated error for null session", () => {
      const res = evaluateUserActiveStatus(null);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe("unauthenticated");
        expect(res.error).toBe("Authentication required.");
      }
    });

    it("allows active non-suspended user without allowlist flag", () => {
      const res = evaluateUserActiveStatus(activeSession);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.user.profile.isSuspended).toBe(false);
      }
    });

    it("blocks suspended user when no allowlisted action is provided", () => {
      const res = evaluateUserActiveStatus(suspendedSession);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe("suspended");
        expect(res.error).toMatch(/account suspended/i);
      }
    });

    it("allows suspended user to perform all explicitly allowlisted actions", () => {
      for (const action of SUSPENSION_ALLOWLISTED_ACTIONS) {
        const res = evaluateUserActiveStatus(suspendedSession, {
          allowlistedAction: action,
        });
        expect(res.ok).toBe(true);
      }
    });

    it("strictly prevents the allowlist from growing or shrinking silently", () => {
      // Must match exact allowlist defined in spec
      expect(SUSPENSION_ALLOWLISTED_ACTIONS).toEqual([
        "logout",
        "delete_review",
        "delete_post",
        "delete_comment",
        "delete_collection",
        "delete_account",
        "read_suspended",
        "appeal_suspension",
      ]);
    });

    it("rejects non-allowlisted actions for suspended users", () => {
      const res = evaluateUserActiveStatus(suspendedSession, {
        allowlistedAction:
          "create_post" as unknown as SuspensionAllowlistedAction,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe("suspended");
      }
    });
  });

  describe("2. suspendUserSchema Reason Validation (5-500 chars)", () => {
    it("rejects missing or empty reason", () => {
      const res = suspendUserSchema.safeParse({
        userId: "123e4567-e89b-12d3-a456-426614174000",
      });
      expect(res.success).toBe(false);
    });

    it("rejects reason shorter than 5 characters", () => {
      const res = suspendUserSchema.safeParse({
        userId: "123e4567-e89b-12d3-a456-426614174000",
        reason: "spam",
      });
      expect(res.success).toBe(false);
    });

    it("rejects reason longer than 500 characters", () => {
      const res = suspendUserSchema.safeParse({
        userId: "123e4567-e89b-12d3-a456-426614174000",
        reason: "a".repeat(501),
      });
      expect(res.success).toBe(false);
    });

    it("accepts valid reason between 5 and 500 characters", () => {
      const res = suspendUserSchema.safeParse({
        userId: "123e4567-e89b-12d3-a456-426614174000",
        reason: "Violated community harassment guidelines in reviews.",
      });
      expect(res.success).toBe(true);
    });
  });

  describe("3. isSuspensionPathAllowlisted Pure Route Check", () => {
    it("allowlists exact system routes: /suspended, /login, /logout, /account-deleted", () => {
      expect(isSuspensionPathAllowlisted("/suspended")).toBe(true);
      expect(isSuspensionPathAllowlisted("/login")).toBe(true);
      expect(isSuspensionPathAllowlisted("/logout")).toBe(true);
      expect(isSuspensionPathAllowlisted("/account-deleted")).toBe(true);
    });

    it("allowlists auth callbacks and static assets", () => {
      expect(isSuspensionPathAllowlisted("/auth/callback")).toBe(true);
      expect(isSuspensionPathAllowlisted("/auth/callback?code=xyz")).toBe(true);
      expect(isSuspensionPathAllowlisted("/_next/static/chunks/app.js")).toBe(
        true
      );
      expect(isSuspensionPathAllowlisted("/favicon.ico")).toBe(true);
      expect(isSuspensionPathAllowlisted("/brand/logo-mark.svg")).toBe(true);
    });

    it("blocks normal app pages for suspended users", () => {
      expect(isSuspensionPathAllowlisted("/")).toBe(false);
      expect(isSuspensionPathAllowlisted("/browse")).toBe(false);
      expect(isSuspensionPathAllowlisted("/library")).toBe(false);
      expect(isSuspensionPathAllowlisted("/settings")).toBe(false);
      expect(isSuspensionPathAllowlisted("/title/cowboy-bebop")).toBe(false);
      expect(isSuspensionPathAllowlisted("/collections")).toBe(false);
      expect(isSuspensionPathAllowlisted("/kanongram")).toBe(false);
    });
  });
});
