import { describe, it, expect } from "vitest";
import {
  formatCommentRelativeTime,
  computeCommentRemaining,
  resolveCommentSectionState,
} from "./ui-helpers";

describe("Comments UI Helpers (Pure Functions)", () => {
  describe("formatCommentRelativeTime", () => {
    it("formats recent timestamps as 'just now'", () => {
      const now = Date.now();
      expect(formatCommentRelativeTime(now - 10 * 1000)).toBe("just now");
      expect(formatCommentRelativeTime(now - 40 * 1000)).toBe("just now");
    });

    it("formats minutes ago", () => {
      const now = Date.now();
      expect(formatCommentRelativeTime(now - 2 * 60 * 1000)).toBe("2m ago");
      expect(formatCommentRelativeTime(now - 45 * 60 * 1000)).toBe("45m ago");
    });

    it("formats hours ago", () => {
      const now = Date.now();
      expect(formatCommentRelativeTime(now - 2 * 60 * 60 * 1000)).toBe(
        "2h ago"
      );
      expect(formatCommentRelativeTime(now - 23 * 60 * 60 * 1000)).toBe(
        "23h ago"
      );
    });

    it("formats days ago", () => {
      const now = Date.now();
      expect(formatCommentRelativeTime(now - 3 * 24 * 60 * 60 * 1000)).toBe(
        "3d ago"
      );
    });

    it("handles future or invalid timestamps gracefully", () => {
      expect(formatCommentRelativeTime(Date.now() + 10000)).toBe("just now");
      expect(formatCommentRelativeTime("invalid-date")).toBe("just now");
    });
  });

  describe("computeCommentRemaining", () => {
    it("calculates remaining count for valid text", () => {
      const res = computeCommentRemaining(100, 500);
      expect(res.remaining).toBe(400);
      expect(res.isOverLimit).toBe(false);
      expect(res.canSubmit).toBe(true);
    });

    it("disallows submission when length is 0", () => {
      const res = computeCommentRemaining(0, 500);
      expect(res.remaining).toBe(500);
      expect(res.isOverLimit).toBe(false);
      expect(res.canSubmit).toBe(false);
    });

    it("flags over-limit when length exceeds 500 characters", () => {
      const res = computeCommentRemaining(501, 500);
      expect(res.remaining).toBe(-1);
      expect(res.isOverLimit).toBe(true);
      expect(res.canSubmit).toBe(false);
    });
  });

  describe("resolveCommentSectionState", () => {
    it("returns 'global_paused' when platform switch is disabled", () => {
      const state = resolveCommentSectionState({
        isLoggedIn: true,
        isSuspended: false,
        globalEnabled: false,
        adminLocked: false,
        ownerDisabled: false,
      });
      expect(state).toBe("global_paused");
    });

    it("returns 'admin_locked' when thread is locked by an administrator", () => {
      const state = resolveCommentSectionState({
        isLoggedIn: true,
        isSuspended: false,
        globalEnabled: true,
        adminLocked: true,
        ownerDisabled: false,
      });
      expect(state).toBe("admin_locked");
    });

    it("returns 'owner_disabled' when author turned comments off", () => {
      const state = resolveCommentSectionState({
        isLoggedIn: true,
        isSuspended: false,
        globalEnabled: true,
        adminLocked: false,
        ownerDisabled: true,
      });
      expect(state).toBe("owner_disabled");
    });

    it("returns 'login_required' when viewer is not logged in", () => {
      const state = resolveCommentSectionState({
        isLoggedIn: false,
        isSuspended: false,
        globalEnabled: true,
        adminLocked: false,
        ownerDisabled: false,
      });
      expect(state).toBe("login_required");
    });

    it("returns 'suspended' when user account is suspended", () => {
      const state = resolveCommentSectionState({
        isLoggedIn: true,
        isSuspended: true,
        globalEnabled: true,
        adminLocked: false,
        ownerDisabled: false,
      });
      expect(state).toBe("suspended");
    });

    it("returns 'active' when user is authenticated, non-suspended, and thread is open", () => {
      const state = resolveCommentSectionState({
        isLoggedIn: true,
        isSuspended: false,
        globalEnabled: true,
        adminLocked: false,
        ownerDisabled: false,
      });
      expect(state).toBe("active");
    });
  });
});
