import React from "react";
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Header } from "./header";
import type { SessionUser } from "@/lib/types";

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/components/layout/global-search", () => ({
  useGlobalSearch: () => ({ openSearch: vi.fn() }),
}));

vi.mock("@/components/layout/theme-switcher", () => ({
  ThemeSwitcher: () => <button type="button" data-testid="theme-switcher" />,
}));

vi.mock("@/components/notifications/notification-bell", () => ({
  NotificationBell: () => (
    <button type="button" data-testid="notification-bell" />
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

function render(props: React.ComponentProps<typeof Header>) {
  return renderToStaticMarkup(<Header {...props} />);
}

/** The page-icon nav markup only. */
function navRow(html: string): string {
  const start = html.indexOf('<nav aria-label="Main Navigation"');
  expect(start, "main nav row missing").toBeGreaterThan(-1);
  return html.slice(start, html.indexOf("</nav>", start));
}

function navLabels(html: string): string[] {
  return [...navRow(html).matchAll(/<a [^>]*aria-label="([^"]+)"/g)].map(
    (m) => m[1]
  );
}

describe("Header (single-row layout)", () => {
  beforeEach(() => {
    mockPathname = "/";
  });

  it("renders one row: home brand link, then the page icons, then search with ⌘K, and no world switcher", () => {
    const html = render({ currentUser: null });
    expect(html).toContain('aria-label="Kanon Light Home"');
    expect(html).toContain('aria-label="Open search dialog"');
    expect(html).toContain("⌘K");
    expect(html).not.toMatch(/KanonNight|Switch world|world-/);
    const nav = html.indexOf('<nav aria-label="Main Navigation"');
    expect(html.indexOf('aria-label="Kanon Light Home"')).toBeLessThan(nav);
    expect(nav).toBeLessThan(html.indexOf('aria-label="Open search dialog"'));
  });

  it("has no second header row: the page icons sit in the top row, hidden below md", () => {
    const html = render({ currentUser: null });
    const navStart = html.indexOf('<nav aria-label="Main Navigation"');
    const navTag = html.slice(navStart, html.indexOf(">", navStart));
    expect(navTag).toContain("hidden");
    expect(navTag).toContain("md:flex");
    expect(navTag).toContain("flex-1");
    expect(html).not.toContain("border-border-strong/45");
    // The header holds exactly one row container.
    const header = html.slice(0, html.indexOf("</header>"));
    expect(header.match(/max-w-\[1240px\]/g)).toHaveLength(1);
  });

  it("guest: shows public nav items, Log in and Sign up, and no bell or account menu", () => {
    const html = render({ currentUser: null });
    expect(navLabels(html)).toEqual(["Explore", "Kanongram", "Collections"]);
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/signup"');
    expect(html).not.toContain('data-testid="notification-bell"');
    expect(html).not.toContain('aria-label="User profile menu"');
    expect(html).toContain('data-testid="theme-switcher"');
  });

  it("signed-in user: adds Taste Circle, bell and account menu; Library and Admin are not top items", () => {
    const html = render({ currentUser: user() });
    expect(navLabels(html)).toEqual([
      "Explore",
      "Kanongram",
      "Collections",
      "Taste Circle",
    ]);
    expect(html).toContain('data-testid="notification-bell"');
    expect(html).toContain('aria-label="User profile menu"');
    expect(html).not.toContain('href="/signup"');
  });

  it("admin with Academy on: Academy and Admin stay out of the top bar (avatar menu only)", () => {
    const html = render({ currentUser: user("admin"), academyEnabled: true });
    expect(navLabels(html)).toEqual([
      "Explore",
      "Kanongram",
      "Collections",
      "Taste Circle",
    ]);
  });

  it("puts a Browse menu button at the end of the top bar, active on browse pages", () => {
    mockPathname = "/browse";
    const nav = navRow(render({ currentUser: null }));
    const button = nav.match(/<button [^>]*aria-label="Browse"[^>]*>/)?.[0];
    expect(button).toBeDefined();
    expect(button).toContain('aria-haspopup="dialog"');
    expect(button).toContain('data-active="true"');
    expect(nav.lastIndexOf('aria-label="Browse"')).toBeGreaterThan(
      nav.lastIndexOf('aria-label="Collections"')
    );
  });

  it("marks Collections active on /library and /tiers", () => {
    for (const p of ["/library", "/tiers/abc"]) {
      mockPathname = p;
      const nav = navRow(render({ currentUser: user() }));
      const active = nav.match(/<a [^>]*aria-current="page"[^>]*>/g) ?? [];
      expect(active).toHaveLength(1);
      expect(active[0]).toContain('aria-label="Collections"');
    }
  });

  it("never shows Cardverse, KanonNight, Awards, Fan Playground, Media and News, or Mobile verified", () => {
    const html = render({ currentUser: user("admin"), academyEnabled: true });
    for (const banned of [
      "Cardverse",
      "KanonNight",
      "Awards",
      "Fan Playground",
      "Media &amp; News",
      "Mobile verified",
    ]) {
      expect(html).not.toContain(banned);
    }
  });

  it("every nav item is a 44px tooltip trigger with a 20px icon, and inactive items show no text label", () => {
    mockPathname = "/browse";
    const nav = navRow(render({ currentUser: user() }));
    const links = [...nav.matchAll(/<a [^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]);
    expect(links).toHaveLength(4);
    for (const link of links) {
      // Radix TooltipTrigger marks its child with data-state.
      expect(link).toMatch(/data-state="(closed|delayed-open|instant-open)"/);
      expect(link).toContain("h-11");
      expect(link).toContain("min-w-11");
      if (!link.includes('aria-current="page"')) {
        expect(link).toContain("h-5 w-5");
        expect(link).not.toContain("<span");
      }
    }
  });

  it("marks only the active item with aria-current, its label, mint text, 10% mint fill and a mint ring", () => {
    mockPathname = "/taste/compare/lin";
    const nav = navRow(render({ currentUser: user() }));
    const active = [
      ...nav.matchAll(/<a [^>]*aria-current="page"[^>]*>[\s\S]*?<\/a>/g),
    ];
    expect(active).toHaveLength(1);
    const link = active[0][0];
    expect(link).toContain('aria-label="Taste Circle"');
    expect(link).toContain("<span>Taste Circle</span>");
    expect(link).toContain("text-accent-fg");
    expect(link).toContain("bg-primary/10");
    expect(link).toContain("ring-1");
    expect(link).toContain("ring-accent-fg/35");
  });

  it("uses only tokens in the header (no raw hex colours)", () => {
    const html = render({ currentUser: user("admin"), academyEnabled: true });
    const classAttrs = [...html.matchAll(/class="([^"]*)"/g)].map((m) => m[1]);
    for (const cls of classAttrs) {
      expect(cls).not.toMatch(/#[0-9a-f]{3,8}/i);
    }
  });

  it("keeps the deleted left sidebar module out of the layout folder", () => {
    const layoutDir = path.join(process.cwd(), "src/components/layout");
    expect(fs.existsSync(path.join(layoutDir, "sidebar.tsx"))).toBe(false);
  });

  it("puts the mobile menu button in the same row, after the page icons", () => {
    for (const currentUser of [null, user()]) {
      const html = render({ currentUser });
      const button = html.indexOf('aria-label="Open menu"');
      expect(button).toBeGreaterThan(
        html.indexOf('<nav aria-label="Main Navigation"')
      );
      expect(button).toBeLessThan(html.indexOf("</header>"));
    }
  });

  it("shows the row-1 theme switcher from md up only (below md it is in the drawer)", () => {
    const html = render({ currentUser: null });
    expect(html).toMatch(
      /<div class="hidden md:flex"><button type="button" data-testid="theme-switcher"/
    );
  });
});
