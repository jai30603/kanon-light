import { describe, it, expect } from "vitest";
import { inviteState, invitePath, isValidInviteUsername } from "./rules";

describe("taste invite rules", () => {
  const base = {
    viewerId: "v",
    targetId: "t",
    tasteEnabled: true,
    viewerOptedOut: false,
    ratedCount: 10,
    gate: 5,
  };

  it("routes each visitor to the right next step", () => {
    expect(inviteState({ ...base, viewerId: null })).toBe("guest");
    expect(inviteState({ ...base, viewerId: "t" })).toBe("self");
    expect(inviteState({ ...base, tasteEnabled: false })).toBe("taste_off");
    expect(inviteState({ ...base, viewerOptedOut: true })).toBe("taste_off");
    expect(inviteState({ ...base, ratedCount: 4 })).toBe("needs_ratings");
    expect(inviteState(base)).toBe("ready");
  });

  it("builds and validates invite paths", () => {
    expect(invitePath("Kira_01")).toBe("/join/kira_01");
    expect(isValidInviteUsername("kira_01")).toBe(true);
    expect(isValidInviteUsername("../admin")).toBe(false);
    expect(isValidInviteUsername("ab")).toBe(false);
  });
});
