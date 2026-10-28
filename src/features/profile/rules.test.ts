import { describe, it, expect } from "vitest";
import { canViewFullSuspendedProfile, isUserSearchable } from "./rules";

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
