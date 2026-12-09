import { describe, it, expect } from "vitest";
import {
  getSidebarNavLinks,
  getKanongramSubLinks,
  getMobileTabs,
  isKanongramTabAllowed,
  isNavLinkActive,
} from "./rules";

describe("Navigation Visibility Rules (Guest vs Authenticated)", () => {
  describe("Desktop Sidebar Navigation", () => {
    it("hides Library, Taste Circle and Admin for guests", () => {
      const links = getSidebarNavLinks(false, false, false);
      const labels = links.map((l) => l.label);

      expect(labels).toContain("Overview");
      expect(labels).toContain("Browse");
      expect(labels).toContain("Collections");
      expect(labels).toContain("Kanongram");
      expect(labels).not.toContain("Library");
      expect(labels).not.toContain("Taste Circle");
      expect(labels).not.toContain("Academy");
      expect(labels).not.toContain("Admin");
    });

    it("hides Academy for guests even if academyEnabled is true", () => {
      const links = getSidebarNavLinks(false, false, true);
      const labels = links.map((l) => l.label);
      expect(labels).not.toContain("Academy");
    });

    it("hides Academy for authenticated users when academyEnabled is false", () => {
      const links = getSidebarNavLinks(true, false, false);
      const labels = links.map((l) => l.label);
      expect(labels).toContain("Library");
      expect(labels).toContain("Taste Circle");
      expect(labels).not.toContain("Academy");
    });

    it("shows Academy for authenticated users when academyEnabled is true", () => {
      const links = getSidebarNavLinks(true, false, true);
      const labels = links.map((l) => l.label);
      expect(labels).toContain("Library");
      expect(labels).toContain("Taste Circle");
      expect(labels).toContain("Academy");
      expect(labels).not.toContain("Admin");
    });

    it("shows Library and Taste Circle for authenticated users and Admin only for admins", () => {
      const userLinks = getSidebarNavLinks(true, false);
      const userLabels = userLinks.map((l) => l.label);
      expect(userLabels).toContain("Library");
      expect(userLabels).toContain("Taste Circle");
      expect(userLabels).not.toContain("Admin");

      const adminLinks = getSidebarNavLinks(true, true);
      const adminLabels = adminLinks.map((l) => l.label);
      expect(adminLabels).toContain("Library");
      expect(adminLabels).toContain("Taste Circle");
      expect(adminLabels).toContain("Admin");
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
    it("hides Library and shows Collections + Log In for guests", () => {
      const tabs = getMobileTabs(false);
      const labels = tabs.map((t) => t.label);

      expect(labels).toEqual([
        "Explore",
        "Browse",
        "Collections",
        "Kanongram",
        "Log In",
      ]);
      expect(labels).not.toContain("Library");
      expect(labels).not.toContain("Profile");
    });

    it("shows Library and Profile for authenticated users", () => {
      const tabs = getMobileTabs(true, "alex");
      const labels = tabs.map((t) => t.label);

      expect(labels).toEqual([
        "Explore",
        "Browse",
        "Kanongram",
        "Library",
        "Profile",
      ]);
      expect(tabs.find((t) => t.label === "Profile")?.href).toBe("/u/alex");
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

  describe("Header nav gating (one item per role and flag)", () => {
    it("keeps the exact item order for guest, signed-in, academy and admin", () => {
      const labels = (auth: boolean, admin: boolean, academy: boolean) =>
        getSidebarNavLinks(auth, admin, academy).map((l) => l.label);
      expect(labels(false, false, false)).toEqual([
        "Overview",
        "Browse",
        "Collections",
        "Kanongram",
      ]);
      expect(labels(false, true, true)).toEqual([
        "Overview",
        "Browse",
        "Collections",
        "Kanongram",
      ]);
      expect(labels(true, false, false)).toEqual([
        "Overview",
        "Browse",
        "Collections",
        "Kanongram",
        "Library",
        "Taste Circle",
      ]);
      expect(labels(true, true, true)).toEqual([
        "Overview",
        "Browse",
        "Collections",
        "Kanongram",
        "Library",
        "Taste Circle",
        "Academy",
        "Admin",
      ]);
    });
  });
});
