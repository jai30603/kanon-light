import {
  Compass,
  Grid,
  FolderHeart,
  Rss,
  Bookmark,
  ShieldCheck,
  Sparkles,
  MessageCircle,
  Users,
  Tv,
  Newspaper,
  User,
  LogIn,
  GraduationCap,
  CalendarDays,
  BarChart3,
  Coins,
  ListOrdered,
  Gift,
  Wand2,
  BookOpen,
  BookText,
  Smartphone,
  IdCard,
  Award,
  type LucideIcon,
} from "lucide-react";

export interface NavLinkItem {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  isKanongramGroup?: boolean;
  /** Other sections that count as this link being active (e.g. /library under Collections). */
  alsoActiveOn?: string[];
}

export interface KanongramSectionItem {
  label: string;
  tab: "community" | "chats" | "people" | "news" | "trailers";
  href: string;
  icon: LucideIcon;
}

export type KanongramSubLinkItem = KanongramSectionItem;

export interface MobileTabItem {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  /** Opens the Browse menu sheet instead of navigating. */
  opensBrowseMenu?: boolean;
  alsoActiveOn?: string[];
}

/** Platform switches that add navigation links. All optional, all default off. */
export interface NavFeatureFlags {
  seasonHub?: boolean;
  charts?: boolean;
  forYou?: boolean;
  economy?: boolean;
  tierLists?: boolean;
  invites?: boolean;
}

/** Settings outside the platform switches that add avatar-menu links. */
export interface AccountMenuOptions {
  isAdmin?: boolean;
  academyEnabled?: boolean;
  badgesEnabled?: boolean;
}

/**
 * Top-level header links (docs/NAVIGATION_MAP.md, section 2):
 * Explore, Season (seasonHub on), Kanongram, Collections, Taste Circle (signed in).
 * Browse, Library, Academy and Admin live in the Browse and avatar menus.
 */
export function getSidebarNavLinks(
  isAuthenticated: boolean,
  features: NavFeatureFlags = {}
): NavLinkItem[] {
  const links: NavLinkItem[] = [
    { label: "Explore", href: "/", icon: Compass, exact: true },
  ];
  if (features.seasonHub) {
    links.push({ label: "Season", href: "/season", icon: CalendarDays });
  }
  links.push(
    { label: "Kanongram", href: "/kanongram", icon: Rss },
    {
      label: "Collections",
      href: "/collections",
      icon: FolderHeart,
      alsoActiveOn: ["/library", "/tiers"],
    }
  );
  if (isAuthenticated) {
    links.push({ label: "Taste Circle", href: "/taste", icon: Sparkles });
  }
  return links;
}

/**
 * Browse menu tiles (docs/NAVIGATION_MAP.md, section 3), in display order.
 * For You needs a signed-in user and its switch; Charts needs its switch.
 */
export function getBrowseMenuLinks(
  isAuthenticated: boolean,
  features: NavFeatureFlags = {}
): NavLinkItem[] {
  const links: NavLinkItem[] = [];
  if (features.forYou && isAuthenticated) {
    links.push({ label: "For You", href: "/for-you", icon: Wand2 });
  }
  if (features.charts) {
    links.push({ label: "Charts", href: "/charts", icon: BarChart3 });
  }
  links.push(
    { label: "All titles", href: "/browse", icon: Grid, exact: true },
    { label: "Anime", href: "/browse?type=anime", icon: Tv },
    { label: "Manga", href: "/browse?type=manga", icon: BookOpen },
    { label: "Manhwa", href: "/browse?type=manhwa", icon: Smartphone },
    { label: "Novels", href: "/browse?type=novel", icon: BookText }
  );
  return links;
}

/** Paths the Browse menu covers, for its active state. */
export const BROWSE_MENU_PATHS = ["/browse", "/charts", "/for-you"];

/**
 * Collections hub sections (docs/NAVIGATION_MAP.md, section 5):
 * Discover, Library and My collections (signed in), Tier lists (switch).
 */
export function getCollectionsHubLinks(
  username: string | null | undefined,
  features: NavFeatureFlags = {}
): NavLinkItem[] {
  const links: NavLinkItem[] = [
    { label: "Discover", href: "/collections", icon: Compass },
  ];
  if (username) {
    links.push(
      { label: "Library", href: "/library", icon: Bookmark },
      {
        label: "My collections",
        href: `/u/${username}?tab=collections`,
        icon: FolderHeart,
      }
    );
  }
  if (features.tierLists) {
    links.push({ label: "Tier lists", href: "/tiers", icon: ListOrdered });
  }
  return links;
}

/**
 * Avatar menu and mobile drawer links between Profile and Settings
 * (docs/NAVIGATION_MAP.md, section 6). Each switch-gated link appears only
 * when its switch is on; Admin only for admins.
 */
export function getAccountMenuLinks(
  features: NavFeatureFlags = {},
  options: AccountMenuOptions = {}
): NavLinkItem[] {
  const links: NavLinkItem[] = [
    { label: "Library", href: "/library", icon: Bookmark },
    { label: "Taste Card", href: "/card", icon: IdCard },
  ];
  if (options.badgesEnabled) {
    links.push({ label: "Badges", href: "/badges", icon: Award });
  }
  if (options.academyEnabled) {
    links.push({ label: "Academy", href: "/academy", icon: GraduationCap });
  }
  if (features.economy) {
    links.push({ label: "Wallet & shop", href: "/wallet", icon: Coins });
  }
  if (features.invites) {
    links.push({ label: "Invite friends", href: "/invite", icon: Gift });
  }
  if (options.isAdmin) {
    links.push({ label: "Admin", href: "/admin", icon: ShieldCheck });
  }
  return links;
}

/**
 * Mobile drawer section links (docs/NAVIGATION_MAP.md, section 7):
 * Season (switch) and Taste Circle (signed in), above the account links.
 */
export function getMobileDrawerLinks(
  isAuthenticated: boolean,
  features: NavFeatureFlags = {}
): NavLinkItem[] {
  const links: NavLinkItem[] = [];
  if (features.seasonHub) {
    links.push({ label: "Season", href: "/season", icon: CalendarDays });
  }
  if (isAuthenticated) {
    links.push({ label: "Taste Circle", href: "/taste", icon: Sparkles });
  }
  return links;
}

/**
 * Whether a header nav link is the current page.
 * Exact links match only their own path; others also match nested paths
 * ("/taste/compare/x" is Taste Circle), but not paths that merely share a
 * prefix ("/tasteful" is not "/taste").
 */
export function isNavLinkActive(
  pathname: string | null | undefined,
  link: Pick<NavLinkItem, "href" | "exact" | "alsoActiveOn">
): boolean {
  if (!pathname) return false;
  const matches = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const base = link.href.split("?")[0];
  if (link.exact) return pathname === base;
  return matches(base) || (link.alsoActiveOn ?? []).some(matches);
}

/**
 * Returns Kanongram top-section strip links.
 * Order: Kanongram, Chats, People, News, Trailers
 * - Authenticated: Kanongram, Chats, People, News, Trailers
 * - Guests: Kanongram, News, Trailers (Chats and People are hidden)
 */
export function getKanongramSectionLinks(
  isAuthenticated: boolean
): KanongramSectionItem[] {
  if (!isAuthenticated) {
    return [
      { label: "Kanongram", tab: "community", href: "/kanongram", icon: Rss },
      {
        label: "News",
        tab: "news",
        href: "/kanongram?tab=news",
        icon: Newspaper,
      },
      {
        label: "Trailers",
        tab: "trailers",
        href: "/kanongram?tab=trailers",
        icon: Tv,
      },
    ];
  }

  return [
    { label: "Kanongram", tab: "community", href: "/kanongram", icon: Rss },
    {
      label: "Chats",
      tab: "chats",
      href: "/kanongram?tab=chats",
      icon: MessageCircle,
    },
    {
      label: "People",
      tab: "people",
      href: "/kanongram?tab=people",
      icon: Users,
    },
    {
      label: "News",
      tab: "news",
      href: "/kanongram?tab=news",
      icon: Newspaper,
    },
    {
      label: "Trailers",
      tab: "trailers",
      href: "/kanongram?tab=trailers",
      icon: Tv,
    },
  ];
}

export const getKanongramSubLinks = getKanongramSectionLinks;

/**
 * Bottom mobile tabs (docs/NAVIGATION_MAP.md, section 7).
 * - Signed in: Explore, Browse (menu sheet), Kanongram, Collections, Profile
 * - Guests: Explore, Browse (menu sheet), Kanongram, Collections, Log In
 */
export function getMobileTabs(
  isAuthenticated: boolean,
  username?: string | null
): MobileTabItem[] {
  const tabs: MobileTabItem[] = [
    { label: "Explore", href: "/", icon: Compass, exact: true },
    { label: "Browse", href: "/browse", icon: Grid, opensBrowseMenu: true },
    { label: "Kanongram", href: "/kanongram", icon: Rss },
    {
      label: "Collections",
      href: "/collections",
      icon: FolderHeart,
      alsoActiveOn: ["/library", "/tiers"],
    },
  ];
  tabs.push(
    isAuthenticated
      ? {
          label: "Profile",
          href: username ? `/u/${username}` : "/login",
          icon: User,
        }
      : { label: "Log In", href: "/login", icon: LogIn }
  );
  return tabs;
}

/**
 * Determines whether a requested Kanongram tab is allowed for guests.
 * Chats and People are restricted to authenticated users.
 */
export function isKanongramTabAllowed(
  tab: string | null | undefined,
  isAuthenticated: boolean
): boolean {
  if (!tab) return true;
  const normalized = tab.toLowerCase().trim();
  if (normalized === "chats" || normalized === "people") {
    return isAuthenticated;
  }
  return true;
}
