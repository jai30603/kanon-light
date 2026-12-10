import { describe, it, expect } from "vitest";
import {
  getAccountMenuLinks,
  getBrowseMenuLinks,
  getCollectionsHubLinks,
  getMobileDrawerLinks,
  getSidebarNavLinks,
} from "./rules";

const labels = (items: { label: string }[]) => items.map((i) => i.label);

describe("platform feature navigation", () => {
  it("adds nothing when every switch is off", () => {
    expect(labels(getSidebarNavLinks(true, {}))).toEqual(
      labels(getSidebarNavLinks(true))
    );
    expect(labels(getAccountMenuLinks({}))).toEqual(["Library", "Taste Card"]);
    expect(labels(getBrowseMenuLinks(true, {}))).toEqual([
      "All titles",
      "Anime",
      "Manga",
      "Manhwa",
      "Novels",
    ]);
  });

  it("puts Season right after Explore when the season hub is on", () => {
    expect(labels(getSidebarNavLinks(false, { seasonHub: true }))).toEqual([
      "Explore",
      "Season",
      "Kanongram",
      "Collections",
    ]);
  });

  it("puts For You (signed in) and Charts first in the Browse menu when switched on", () => {
    const on = { forYou: true, charts: true };
    expect(labels(getBrowseMenuLinks(true, on)).slice(0, 3)).toEqual([
      "For You",
      "Charts",
      "All titles",
    ]);
    expect(labels(getBrowseMenuLinks(false, on))).not.toContain("For You");
  });

  it("links the media-type tiles to filtered Browse pages", () => {
    const hrefs = getBrowseMenuLinks(false).map((l) => l.href);
    expect(hrefs).toEqual([
      "/browse",
      "/browse?type=anime",
      "/browse?type=manga",
      "/browse?type=manhwa",
      "/browse?type=novel",
    ]);
  });

  it("lists account extras in a fixed order, each behind its own switch", () => {
    expect(
      labels(
        getAccountMenuLinks(
          { economy: true, tierLists: true, invites: true },
          { isAdmin: true, academyEnabled: true, badgesEnabled: true }
        )
      )
    ).toEqual([
      "Library",
      "Taste Card",
      "Badges",
      "Academy",
      "Wallet & shop",
      "Invite friends",
      "Admin",
    ]);
  });

  it("keeps Wallet, Academy, Badges and Admin hidden by default", () => {
    const shown = labels(getAccountMenuLinks());
    for (const hidden of ["Wallet & shop", "Academy", "Badges", "Admin"]) {
      expect(shown).not.toContain(hidden);
    }
  });

  it("Collections hub: Discover for guests, plus Library and My collections when signed in, Tier lists by switch", () => {
    expect(labels(getCollectionsHubLinks(null))).toEqual(["Discover"]);
    const member = getCollectionsHubLinks("alex", { tierLists: true });
    expect(labels(member)).toEqual([
      "Discover",
      "Library",
      "My collections",
      "Tier lists",
    ]);
    expect(member.find((l) => l.label === "My collections")?.href).toBe(
      "/u/alex?tab=collections"
    );
  });

  it("mobile drawer: Season by switch, Taste Circle when signed in", () => {
    expect(labels(getMobileDrawerLinks(false))).toEqual([]);
    expect(labels(getMobileDrawerLinks(true, { seasonHub: true }))).toEqual([
      "Season",
      "Taste Circle",
    ]);
  });
});
