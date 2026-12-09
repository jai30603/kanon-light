import { describe, it, expect } from "vitest";
import { getAccountMenuLinks, getSidebarNavLinks } from "./rules";

const labels = (items: { label: string }[]) => items.map((i) => i.label);

describe("platform feature navigation", () => {
  it("adds nothing when every switch is off", () => {
    expect(labels(getSidebarNavLinks(true, false, false, {}))).toEqual(
      labels(getSidebarNavLinks(true, false, false))
    );
    expect(getAccountMenuLinks({})).toEqual([]);
  });

  it("puts Season and Charts right after Browse when switched on", () => {
    expect(
      labels(
        getSidebarNavLinks(false, false, false, {
          seasonHub: true,
          charts: true,
        })
      )
    ).toEqual([
      "Overview",
      "Browse",
      "Season",
      "Charts",
      "Collections",
      "Kanongram",
    ]);
  });

  it("lists account extras in a fixed order", () => {
    expect(
      labels(
        getAccountMenuLinks({ economy: true, tierLists: true, invites: true })
      )
    ).toEqual(["Wallet & shop", "Tier lists", "Invite friends"]);
    expect(labels(getAccountMenuLinks({ tierLists: true }))).toEqual([
      "Tier lists",
    ]);
  });
});
