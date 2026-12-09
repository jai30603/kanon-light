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
  type LucideIcon,
} from "lucide-react";

export interface NavLinkItem {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  isKanongramGroup?: boolean;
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
}

/** Platform switches that add header links. All optional, all default off. */
export interface NavFeatureFlags {
  seasonHub?: boolean;
  charts?: boolean;
  economy?: boolean;
  tierLists?: boolean;
  invites?: boolean;
}

/**
 * Returns top-level desktop sidebar links according to authentication and role.
 * - Authenticated users see Overview, Browse, Collections, Kanongram, Library, (Admin if admin)
 * - Guests see Overview, Browse, Collections, Kanongram (Library and Admin are hidden)
 * Season and Charts appear after Browse when their platform switches are on.
 * Kanongram is a plain single nav link (no dropdown accordion).
 */
export function getSidebarNavLinks(
  isAuthenticated: boolean,
  isAdmin = false,
  academyEnabled = false,
  features: NavFeatureFlags = {}
): NavLinkItem[] {
  const links: NavLinkItem[] = [
    { label: "Overview", href: "/", icon: Compass, exact: true },
    { label: "Browse", href: "/browse", icon: Grid },
  ];
  if (features.seasonHub) {
    links.push({ label: "Season", href: "/season", icon: CalendarDays });
  }
  if (features.charts) {
    links.push({ label: "Charts", href: "/charts", icon: BarChart3 });
  }
  links.push(
    { label: "Collections", href: "/collections", icon: FolderHeart },
    {
      label: "Kanongram",
      href: "/kanongram",
      icon: Rss,
    }
  );

  if (isAuthenticated) {
    links.push({ label: "Library", href: "/library", icon: Bookmark });
    links.push({ label: "Taste Circle", href: "/taste", icon: Sparkles });
    if (academyEnabled) {
      links.push({ label: "Academy", href: "/academy", icon: GraduationCap });
    }
    if (isAdmin) {
      links.push({ label: "Admin", href: "/admin", icon: ShieldCheck });
    }
  }

  return links;
}

/**
 * Extra account links (avatar menu and mobile drawer) for signed-in users.
 * Each appears only when its platform switch is on.
 */
export function getAccountMenuLinks(
  features: NavFeatureFlags = {}
): NavLinkItem[] {
  const links: NavLinkItem[] = [];
  if (features.economy) {
    links.push({ label: "Wallet & shop", href: "/wallet", icon: Coins });
  }
  if (features.tierLists) {
    links.push({ label: "Tier lists", href: "/tiers", icon: ListOrdered });
  }
  if (features.invites) {
    links.push({ label: "Invite friends", href: "/invite", icon: Gift });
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
  link: Pick<NavLinkItem, "href" | "exact">
): boolean {
  if (!pathname) return false;
  if (link.exact) return pathname === link.href;
  return pathname === link.href || pathname.startsWith(`${link.href}/`);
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
 * Returns bottom mobile tabs.
 * - Authenticated: Explore (/), Browse (/browse), Kanongram (/kanongram), Library (/library), Profile (/u/[username])
 * - Guests: Explore (/), Browse (/browse), Collections (/collections), Kanongram (/kanongram), Log In (/login)
 */
export function getMobileTabs(
  isAuthenticated: boolean,
  username?: string | null
): MobileTabItem[] {
  if (isAuthenticated) {
    return [
      { label: "Explore", href: "/", icon: Compass, exact: true },
      { label: "Browse", href: "/browse", icon: Grid },
      {
        label: "Kanongram",
        href: "/kanongram",
        icon: Rss,
      },
      { label: "Library", href: "/library", icon: Bookmark },
      {
        label: "Profile",
        href: username ? `/u/${username}` : "/login",
        icon: User,
      },
    ];
  }

  return [
    { label: "Explore", href: "/", icon: Compass, exact: true },
    { label: "Browse", href: "/browse", icon: Grid },
    { label: "Collections", href: "/collections", icon: FolderHeart },
    {
      label: "Kanongram",
      href: "/kanongram",
      icon: Rss,
    },
    { label: "Log In", href: "/login", icon: LogIn },
  ];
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
