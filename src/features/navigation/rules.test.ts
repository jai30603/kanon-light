import { describe, it, expect } from "vitest";
import {
  getSidebarNavLinks,
  getKanongramSubLinks,
  getMobileTabs,
  isKanongramTabAllowed,
  isNavLinkActive,
} from "./rules";

describe("Navigation Visibility Rules (Guest vs Authenticated)", () => {
  describe("Top bar", () => {
    it("guests: Explore, Kanongram, Collections only", () => {
      expect(getSidebarNavLinks(false).map((l) => l.label)).toEqual([
        "Explore",
        "Kanongram",
        "Collections",
      ]);
    });

    it("signed in: adds Taste Circle; Library, Academy and Admin are never top items", () => {
      const labels = getSidebarNavLinks(true).map((l) => l.label);
      expect(labels).toEqual([
        "Explore",
        "Kanongram",
        "Collections",
        "Taste Circle",
      ]);
      for (const hidden of ["Library", "Academy", "Admin", "Browse"]) {
        expect(labels).not.toContain(hidden);
      }
    });
  });

  describe("Kanongram Top Section Navigation", () => {
    it("hides Chats and People for guests while preserving Community, News, and Trailers", () => {
      const subLinks = getKanongramSubLinks(false);
      const tabs = subLinks.map((s) => s.tab);

      expect(tabs).toEqual(["community", "news", "trailers"]);
      expect(tabs).not.toContain("chats");
      expect(tabs).not.toContain("people");
    });

    it("shows all 5 sections in strict order for authenticated users", () => {
      const subLinks = getKanongramSubLinks(true);
      const tabs = subLinks.map((s) => s.tab);

      expect(tabs).toEqual([
        "community",
        "chats",
        "people",
        "news",
        "trailers",
      ]);
    });
  });

  describe("Mobile Tab Bar", () => {
    it("guests: Explore, Browse, Kanongram, Collections, Log In", () => {
      const labels = getMobileTabs(false).map((t) => t.label);
      expect(labels).toEqual([
        "Explore",
        "Browse",
        "Kanongram",
        "Collections",
        "Log In",
      ]);
    });

    it("signed in: Collections replaces Library, Profile links to the user", () => {
      const tabs = getMobileTabs(true, "alex");
      expect(tabs.map((t) => t.label)).toEqual([
        "Explore",
        "Browse",
        "Kanongram",
        "Collections",
        "Profile",
      ]);
      expect(tabs.find((t) => t.label === "Profile")?.href).toBe("/u/alex");
      expect(tabs.find((t) => t.label === "Browse")?.opensBrowseMenu).toBe(
        true
      );
    });
  });

  describe("Kanongram Tab Access Guard", () => {
    it("allows community, news, and trailers for guests", () => {
      expect(isKanongramTabAllowed("community", false)).toBe(true);
      expect(isKanongramTabAllowed("trailers", false)).toBe(true);
      expect(isKanongramTabAllowed("news", false)).toBe(true);
      expect(isKanongramTabAllowed(null, false)).toBe(true);
    });

    it("blocks chats and people for guests", () => {
      expect(isKanongramTabAllowed("chats", false)).toBe(false);
      expect(isKanongramTabAllowed("people", false)).toBe(false);
      expect(isKanongramTabAllowed("CHATS", false)).toBe(false);
      expect(isKanongramTabAllowed("People ", false)).toBe(false);
    });

    it("allows all tabs for authenticated users", () => {
      expect(isKanongramTabAllowed("chats", true)).toBe(true);
      expect(isKanongramTabAllowed("people", true)).toBe(true);
      expect(isKanongramTabAllowed("community", true)).toBe(true);
    });
  });

  describe("Header nav active state (isNavLinkActive)", () => {
    it("matches an exact link only on its own path", () => {
      const home = { href: "/", exact: true };
      expect(isNavLinkActive("/", home)).toBe(true);
      expect(isNavLinkActive("/browse", home)).toBe(false);
    });

    it("matches a section link on its path and nested paths", () => {
      const taste = { href: "/taste" };
      expect(isNavLinkActive("/taste", taste)).toBe(true);
      expect(isNavLinkActive("/taste/compare/lin", taste)).toBe(true);
    });

    it("does not match a path that only shares a prefix", () => {
      expect(isNavLinkActive("/tasteful", { href: "/taste" })).toBe(false);
      expect(isNavLinkActive("/admins", { href: "/admin" })).toBe(false);
    });

    it("is false when there is no pathname", () => {
      expect(isNavLinkActive(null, { href: "/browse" })).toBe(false);
      expect(isNavLinkActive(undefined, { href: "/", exact: true })).toBe(
        false
      );
    });
  });

  describe("Header nav active state for grouped sections", () => {
    it("Collections is active on /library and /tiers, not on look-alike paths", () => {
      const collections = getSidebarNavLinks(true).find(
        (l) => l.label === "Collections"
      )!;
      expect(isNavLinkActive("/collections/abc", collections)).toBe(true);
      expect(isNavLinkActive("/library", collections)).toBe(true);
      expect(isNavLinkActive("/tiers/new", collections)).toBe(true);
      expect(isNavLinkActive("/libraryx", collections)).toBe(false);
    });

    it("ignores the query string when matching a link", () => {
      expect(isNavLinkActive("/browse", { href: "/browse?type=anime" })).toBe(
        true
      );
    });
  });
});
