import React from "react";
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  MobileMenu,
  MobileMenuPanel,
  syncMobileMenuWithPath,
  type MobileMenuState,
} from "./mobile-menu";
import { MobileTabBar } from "./mobile-tab-bar";
import { getMobileDrawerLinks } from "@/features/navigation/rules";
import type { SessionUser } from "@/lib/types";

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/components/layout/theme-switcher", () => ({
  ThemeSwitcher: ({ className }: { className?: string }) => (
    <button type="button" data-testid="theme-switcher" className={className} />
  ),
}));

vi.mock("@/features/auth/actions", () => ({
  logoutAction: vi.fn(),
}));

function user(role: "user" | "admin" = "user"): SessionUser {
  return {
    id: "user-1",
    username: "jail",
    displayName: "Jail",
    initials: "J",
    role,
  } as unknown as SessionUser;
}

function panel(props: Partial<React.ComponentProps<typeof MobileMenuPanel>>) {
  return renderToStaticMarkup(
    <MobileMenuPanel pathname={mockPathname} {...props} />
  );
}

function navLabels(html: string): string[] {
  const start = html.indexOf('<nav aria-label="Menu navigation"');
  const nav = html.slice(start, html.indexOf("</nav>", start));
  return [...nav.matchAll(/<span>([^<]+)<\/span>/g)].map((m) => m[1]);
}

const source = fs.readFileSync(
  path.join(process.cwd(), "src/components/layout/mobile-menu.tsx"),
  "utf8"
);

describe("MobileMenu drawer", () => {
  beforeEach(() => {
    mockPathname = "/";
  });

  describe("gating (same rules as the header nav)", () => {
    it("guest: no section links (all on the bottom bar), Log in and Sign up, no account links", () => {
      const html = panel({ currentUser: null, academyEnabled: true });
      expect(html).not.toContain('aria-label="Menu navigation"');
      expect(getMobileDrawerLinks(false)).toEqual([]);
      expect(html).not.toContain('href="/library"');
      expect(navLabels(html)).not.toContain("Admin");
      expect(html).toContain('href="/login"');
      expect(html).toContain('href="/signup"');
      expect(html).not.toContain("Log out");
      expect(html).not.toContain('href="/settings"');
    });

    it("signed in: member nav items, profile, settings and log out", () => {
      const html = panel({ currentUser: user(), academyEnabled: false });
      expect(navLabels(html)).toEqual(["Taste Circle"]);
      expect(html).toContain('href="/library"');
      expect(html).toContain('href="/card"');
      expect(html).not.toContain('href="/academy"');
      expect(html).not.toContain('href="/admin"');
      expect(html).toContain('href="/u/jail"');
      expect(html).toContain('href="/settings"');
      expect(html).toContain("Log out");
      expect(html).not.toContain('href="/login"');
      expect(html).not.toContain('href="/signup"');
    });

    it("admin with Academy and Badges on: adds Academy, Badges and Admin to the account links", () => {
      const html = panel({
        currentUser: user("admin"),
        academyEnabled: true,
        badgesEnabled: true,
      });
      expect(html).toContain('href="/academy"');
      expect(html).toContain('href="/badges"');
      expect(html).toContain('href="/admin"');
    });

    it("includes the theme switcher and nothing from the do-not-build list", () => {
      for (const html of [
        panel({ currentUser: null }),
        panel({ currentUser: user("admin"), academyEnabled: true }),
      ]) {
        expect(html).toContain('data-testid="theme-switcher"');
        expect(html).not.toMatch(
          /KanonNight|Canonverse|Cardverse|Awards|Points|Mobile verified|world/i
        );
      }
    });

    it("marks the active item with aria-current and gives every item a 44px target", () => {
      mockPathname = "/taste/compare/lin";
      const html = panel({ currentUser: user() });
      const current = [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>/g)];
      expect(current).toHaveLength(1);
      expect(current[0][0]).toContain('href="/taste"');
      for (const tag of html.match(/<(a|button) [^>]*>/g) ?? []) {
        expect(tag).toMatch(/min-h-11|h-11 w-11/);
      }
    });
  });

  describe("keyboard and dialog behaviour", () => {
    it("renders a labelled menu button, closed, only below md", () => {
      const html = renderToStaticMarkup(<MobileMenu currentUser={null} />);
      expect(html).toContain('aria-label="Open menu"');
      expect(html).toContain('aria-expanded="false"');
      expect(html).toContain('aria-haspopup="dialog"');
      expect(html).toContain("md:hidden");
      expect(html).toContain("min-h-11 min-w-11");
      // The drawer content is portalled and not rendered while closed.
      expect(html).not.toContain("Menu navigation");
    });

    it("uses Radix Dialog (focus trap, Escape to close, focus returns to the trigger) with a title and a close button", () => {
      expect(source).toContain('from "@radix-ui/react-dialog"');
      expect(source).toContain("<DialogPrimitive.Trigger asChild>");
      expect(source).toContain("<DialogPrimitive.Content");
      expect(source).toContain("<DialogPrimitive.Title");
      expect(source).toContain('aria-label="Close menu"');
      // Nothing overrides Radix's Escape, outside-click or focus handling.
      expect(source).not.toMatch(
        /onEscapeKeyDown|onPointerDownOutside|onInteractOutside|onCloseAutoFocus|onOpenAutoFocus/
      );
      // Safe-area padding on the drawer.
      expect(source).toContain("pb-safe");
      expect(source).toContain("env(safe-area-inset-top");
    });
  });

  it("closes when the viewport reaches md, where the drawer is hidden", () => {
    expect(source).toContain('MD_UP_QUERY = "(min-width: 48rem)"');
    expect(source).toContain("window.matchMedia(MD_UP_QUERY)");
    expect(source).toContain('addEventListener("change", closeAtMd)');
  });

  describe("close on route change", () => {
    it("keeps the same state object while the path is unchanged", () => {
      const state: MobileMenuState = { open: true, path: "/browse" };
      expect(syncMobileMenuWithPath(state, "/browse")).toBe(state);
    });

    it("closes the drawer when the path changes", () => {
      const state: MobileMenuState = { open: true, path: "/browse" };
      expect(syncMobileMenuWithPath(state, "/collections")).toEqual({
        open: false,
        path: "/collections",
      });
    });

    it("does not reopen when returning to the path it was opened on", () => {
      let state: MobileMenuState = { open: true, path: "/a" };
      state = syncMobileMenuWithPath(state, "/b");
      state = syncMobileMenuWithPath(state, "/a");
      expect(state.open).toBe(false);
    });
  });
});

describe("MobileTabBar (prototype restyle)", () => {
  beforeEach(() => {
    mockPathname = "/browse";
  });

  it("signed in: Explore, Browse, Kanongram, Collections, Profile (Library moves to the drawer)", () => {
    const html = renderToStaticMarkup(<MobileTabBar currentUser={user()} />);
    const labels = [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(labels).toEqual([
      "Mobile Navigation",
      "Explore",
      "Browse",
      "Kanongram",
      "Collections",
      "Profile",
    ]);
    expect(html).not.toContain('href="/library"');
  });

  it("keeps the tab set, with 22px icons over 11px labels", () => {
    const html = renderToStaticMarkup(<MobileTabBar currentUser={null} />);
    for (const label of [
      "Explore",
      "Browse",
      "Collections",
      "Kanongram",
      "Log In",
    ]) {
      expect(html).toContain(`aria-label="${label}"`);
    }
    expect(html).toContain("h-[22px] w-[22px]");
    expect(html).toContain("text-[11px]");
    expect(html).toContain("backdrop-blur-[14px]");
    expect(html).toContain("env(safe-area-inset-bottom");
    expect(html).toContain("md:hidden");
  });

  it("uses the same Rss icon as the desktop nav for Kanongram, not an image", () => {
    for (const currentUser of [null, user()]) {
      const html = renderToStaticMarkup(
        <MobileTabBar currentUser={currentUser} />
      );
      const tab = html.match(
        /<a [^>]*aria-label="Kanongram"[^>]*>.*?<\/a>/
      )?.[0];
      expect(tab).toBeDefined();
      expect(tab).toContain("lucide-rss");
      expect(tab).not.toContain("<img");
      expect(html).not.toContain("kanongram-icon.png");
    }
  });

  it("Browse is a button that opens the Browse sheet, mint while on a browse page", () => {
    const html = renderToStaticMarkup(<MobileTabBar currentUser={user()} />);
    const browse = html.match(/<button [^>]*aria-label="Browse"[^>]*>/)?.[0];
    expect(browse).toBeDefined();
    expect(browse).toContain('aria-haspopup="dialog"');
    expect(browse).toContain("text-accent-fg");
    expect(html).not.toMatch(/<a [^>]*aria-current="page"/);
  });

  it("marks only the active link tab with aria-current, Collections also on /library", () => {
    mockPathname = "/library";
    const html = renderToStaticMarkup(<MobileTabBar currentUser={user()} />);
    const current = [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>/g)];
    expect(current).toHaveLength(1);
    expect(current[0][0]).toContain('aria-label="Collections"');
    expect(current[0][0]).toContain("text-accent-fg");
  });
});
