import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  canViewFullSuspendedProfile,
  isUserSearchable,
  canPerformUserSearch,
} from "./rules";

describe("Profile Visibility: canViewFullSuspendedProfile", () => {
  it("allows all viewers to see full profile when target is not suspended", () => {
    // Regular viewer
    expect(
      canViewFullSuspendedProfile({
        isTargetSuspended: false,
        viewerRole: "user",
        viewerId: "viewer-1",
        targetId: "target-1",
      })
    ).toBe(true);

    // Anonymous viewer
    expect(
      canViewFullSuspendedProfile({
        isTargetSuspended: false,
        viewerRole: null,
      })
    ).toBe(true);

    // Admin viewer
    expect(
      canViewFullSuspendedProfile({
        isTargetSuspended: false,
        viewerRole: "admin",
      })
    ).toBe(true);
  });

  it("allows only administrators to see the full profile of a suspended user", () => {
    expect(
      canViewFullSuspendedProfile({
        isTargetSuspended: true,
        viewerRole: "admin",
        viewerId: "admin-1",
        targetId: "suspended-1",
      })
    ).toBe(true);
  });

  it("blocks non-admin viewers from seeing the full profile of a suspended user", () => {
    // Normal user
    expect(
      canViewFullSuspendedProfile({
        isTargetSuspended: true,
        viewerRole: "user",
        viewerId: "viewer-2",
        targetId: "suspended-1",
      })
    ).toBe(false);

    // Anonymous guest
    expect(
      canViewFullSuspendedProfile({
        isTargetSuspended: true,
        viewerRole: null,
        viewerId: null,
        targetId: "suspended-1",
      })
    ).toBe(false);

    // Suspended user viewing their own public profile (must see minimal card on public URL)
    expect(
      canViewFullSuspendedProfile({
        isTargetSuspended: true,
        viewerRole: "user",
        viewerId: "suspended-1",
        targetId: "suspended-1",
      })
    ).toBe(false);
  });
});

describe("User Discovery: isUserSearchable filter condition", () => {
  it("allows non-suspended users to be discoverable by regular viewers", () => {
    expect(isUserSearchable({ isSuspended: false, isAdminViewer: false })).toBe(
      true
    );
    expect(isUserSearchable({ isSuspended: false })).toBe(true);
  });

  it("excludes suspended users from discovery for non-admin viewers", () => {
    expect(isUserSearchable({ isSuspended: true, isAdminViewer: false })).toBe(
      false
    );
    expect(isUserSearchable({ isSuspended: true })).toBe(false);
  });

  it("permits suspended users in search results when viewer is an administrator", () => {
    expect(isUserSearchable({ isSuspended: true, isAdminViewer: true })).toBe(
      true
    );
  });
});

describe("User Discovery: canPerformUserSearch guest gate", () => {
  it("returns false for guests and unauthenticated viewers", () => {
    expect(canPerformUserSearch(null)).toBe(false);
    expect(canPerformUserSearch(undefined)).toBe(false);
    expect(canPerformUserSearch("")).toBe(false);
    expect(canPerformUserSearch("   ")).toBe(false);
  });

  it("returns true for authenticated user IDs", () => {
    expect(canPerformUserSearch("user-123")).toBe(true);
    expect(canPerformUserSearch("00000000-0000-0000-0000-000000000001")).toBe(
      true
    );
  });

  describe("Admin View of Suspended Profiles Contract", () => {
    it("ensures ProfilePage passes viewerIsAdmin to getUserProfileData and getUserCollections", () => {
      const pageFile = fs.readFileSync(
        path.resolve(process.cwd(), "src/app/u/[username]/page.tsx"),
        "utf-8"
      );

      // 1. Derives viewerIsAdmin from session
      expect(pageFile).toMatch(
        /viewerIsAdmin\s*=\s*session\?\.profile\?\.role === "admin"/
      );

      // 2. Passes viewerIsAdmin to getUserProfileData
      expect(pageFile).toMatch(/getUserProfileData[\s\S]*?viewerIsAdmin/);

      // 3. Passes viewerIsAdmin to getUserCollections
      expect(pageFile).toMatch(/getUserCollections[\s\S]*?viewerIsAdmin/);
    });
  });
});
