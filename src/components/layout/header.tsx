"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useGlobalSearch } from "@/components/layout/global-search";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  getAccountMenuLinks,
  getSidebarNavLinks,
  isNavLinkActive,
} from "@/features/navigation/rules";
import { usePlatformFeatures } from "@/components/ui/covers-context";
import { cn } from "@/lib/utils";
import { Search, User, Bookmark, Settings, LogOut } from "lucide-react";
import { SessionUser, UserProfile } from "@/lib/types";
import { logoutAction } from "@/features/auth/actions";

import { BrandLogo, BrandMark } from "@/components/ui/brand-logo";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { MobileMenu } from "@/components/layout/mobile-menu";

export interface HeaderProps {
  currentUser?: SessionUser | UserProfile | null;
  academyEnabled?: boolean;
}

export function Header({ currentUser, academyEnabled = false }: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { openSearch } = useGlobalSearch();
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const isAdmin = currentUser?.role === "admin";
  const isAuthenticated = Boolean(currentUser);
  const features = usePlatformFeatures();
  const navLinks = getSidebarNavLinks(
    isAuthenticated,
    isAdmin,
    academyEnabled,
    features
  );
  const accountLinks = getAccountMenuLinks(features);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutAction();
    } catch {
      router.push("/login");
    }
  }

  return (
    <TooltipProvider delayDuration={150}>
      <header className="glass-strong sticky top-0 z-40 w-full border-b print:hidden">
        {/* One row: brand, page icons (md and up), search, bell, theme, account */}
        <div className="mx-auto flex min-h-[68px] max-w-[1240px] items-center justify-between gap-3 px-4 py-2 sm:px-6 md:min-h-16 md:gap-4 lg:px-8">
          {/* Brand: plain link home (no world switcher) */}
          <div className="flex shrink-0 items-center">
            <Link
              href="/"
              aria-label="Kanon Light Home"
              className="focus-visible:ring-ring flex min-h-11 min-w-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 sm:hidden md:flex lg:hidden"
            >
              <BrandMark size={28} />
            </Link>
            <div className="hidden sm:block md:hidden lg:block">
              <BrandLogo size="sm" href="/" />
            </div>
          </div>

          {/* Page icons (md and up). Labels are tooltips; the active item shows its label. */}
          <nav
            aria-label="Main Navigation"
            className="hidden min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto md:flex lg:gap-1.5"
          >
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = isNavLinkActive(pathname, link);

              return (
                <Tooltip key={link.href}>
                  <TooltipTrigger asChild>
                    <Link
                      href={link.href}
                      aria-label={link.label}
                      aria-current={isActive ? "page" : undefined}
                      data-active={isActive ? "true" : undefined}
                      className={cn(
                        "focus-visible:outline-ring flex h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold whitespace-nowrap transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2",
                        isActive
                          ? "bg-primary/10 text-accent-fg ring-accent-fg/35 glow-soft gap-2 px-3.5 ring-1 ring-inset"
                          : "text-text-secondary hover:bg-glass hover:text-text px-0 hover:-translate-y-px"
                      )}
                    >
                      {isActive ? (
                        <>
                          <Icon
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0"
                            strokeWidth={2}
                          />
                          <span>{link.label}</span>
                        </>
                      ) : (
                        <Icon
                          aria-hidden="true"
                          className="h-5 w-5 shrink-0"
                          strokeWidth={2}
                        />
                      )}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={8}>
                    {link.label}
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </nav>

          {/* Right: Search, Notification, Theme Switcher, Avatar / Auth Buttons */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Global Search Trigger (opens the ⌘K GlobalSearch dialog) */}
            <button
              type="button"
              onClick={openSearch}
              aria-label="Open search dialog"
              className="border-glass-border bg-glass text-muted hover:border-text-secondary/40 md:hover:border-border-hover md:hover:glow-soft hover:text-text focus-visible:ring-ring flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-0 text-xs transition-all focus-visible:ring-2 focus-visible:outline-none sm:min-h-9 sm:min-w-0 sm:px-3.5 sm:py-1.5 md:h-10 md:w-10 md:px-0 xl:w-auto xl:min-w-[220px] xl:justify-start xl:px-3.5"
            >
              <Search className="text-muted h-3.5 w-3.5 shrink-0 md:h-4 md:w-4" />
              <span className="hidden flex-1 text-left text-[13px] xl:inline">
                Search anime, manga, manhwa, novels
              </span>
              <kbd className="border-border bg-surface text-muted hidden items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] xl:inline-flex">
                ⌘K
              </kbd>
            </button>

            {/* Notification Bell with Dropdown Inbox & Realtime Indicator */}
            {currentUser && (
              <NotificationBell currentUsername={currentUser.username} />
            )}

            {/* Theme Customizer Switcher (below md it lives in the menu drawer) */}
            <div className="hidden md:flex">
              <ThemeSwitcher />
            </div>

            {/* User Avatar Menu or Log in / Sign up buttons */}
            {currentUser ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="User profile menu"
                    className="focus-visible:ring-ring cursor-pointer rounded-full p-0.5 focus:outline-none focus-visible:ring-2"
                  >
                    <UserAvatar
                      name={currentUser.displayName || currentUser.username}
                      initials={currentUser.initials}
                      size="sm"
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="flex flex-col space-y-0.5">
                    <span className="text-text truncate text-xs font-semibold normal-case">
                      {currentUser.displayName || currentUser.username}
                    </span>
                    <span className="text-muted truncate font-mono text-[10px] lowercase">
                      @{currentUser.username}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link
                      href={`/u/${currentUser.username}`}
                      className="flex cursor-pointer items-center gap-2"
                    >
                      <User className="text-muted h-3.5 w-3.5" />
                      <span>Public Profile</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link
                      href="/library"
                      className="flex cursor-pointer items-center gap-2"
                    >
                      <Bookmark className="text-muted h-3.5 w-3.5" />
                      <span>Personal Library</span>
                    </Link>
                  </DropdownMenuItem>
                  {accountLinks.map((link) => {
                    const Icon = link.icon;
                    return (
                      <DropdownMenuItem key={link.href} asChild>
                        <Link
                          href={link.href}
                          className="flex cursor-pointer items-center gap-2"
                        >
                          <Icon className="text-muted h-3.5 w-3.5" />
                          <span>{link.label}</span>
                        </Link>
                      </DropdownMenuItem>
                    );
                  })}
                  <DropdownMenuItem asChild>
                    <Link
                      href="/settings"
                      className="flex cursor-pointer items-center gap-2"
                    >
                      <Settings className="text-muted h-3.5 w-3.5" />
                      <span>Settings</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={isLoggingOut}
                    onClick={handleLogout}
                    className="text-danger focus:text-danger flex cursor-pointer items-center gap-2"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{isLoggingOut ? "Logging out..." : "Log out"}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-1 sm:gap-1.5">
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="min-h-11 px-2.5 sm:min-h-8 sm:px-3.5"
                >
                  <Link href="/login">Log in</Link>
                </Button>
                <Button
                  asChild
                  variant="default"
                  size="sm"
                  className="min-h-11 px-3 sm:min-h-8 sm:px-3.5"
                >
                  <Link href="/signup">Sign up</Link>
                </Button>
              </div>
            )}

            {/* Below md: menu button + drawer (nav, account, theme) */}
            <MobileMenu
              currentUser={currentUser}
              academyEnabled={academyEnabled}
            />
          </div>
        </div>
      </header>
    </TooltipProvider>
  );
}
