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
  Sparkles,
  Search,
  Bell,
  User,
  Bookmark,
  Settings,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SessionUser, UserProfile } from "@/lib/types";
import { logoutAction } from "@/features/auth/actions";

export interface HeaderProps {
  currentUser?: SessionUser | UserProfile | null;
}

export function Header({ currentUser }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { openSearch } = useGlobalSearch();
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const navLinks = [
    { label: "Explore", href: "/", exact: true },
    { label: "Browse", href: "/browse" },
    { label: "Library", href: "/library" },
  ];

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutAction();
    } catch {
      router.push("/login");
    }
  }

  return (
    <header className="border-border bg-surface/90 sticky top-0 z-40 w-full border-b backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Left: Logo & Desktop Navigation */}
        <div className="flex items-center gap-6 md:gap-8">
          <Link
            href="/"
            className="text-text hover:text-primary focus-visible:ring-primary flex items-center gap-2 rounded font-bold tracking-tight transition-colors focus:outline-none focus-visible:ring-1"
          >
            <div className="bg-primary/15 border-primary/30 text-primary flex h-7 w-7 items-center justify-center rounded-[var(--radius-button)] border">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="font-heading text-base font-extrabold tracking-wider uppercase">
              Kanon Light
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => {
              const isActive = link.exact
                ? pathname === link.href
                : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "focus-visible:ring-primary rounded-[var(--radius-button)] px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-1",
                    isActive
                      ? "bg-surface-2 text-text border-border border font-semibold"
                      : "text-text-secondary hover:text-text hover:bg-surface-2/60"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Search, Notification, Theme Switcher, Avatar / Auth Buttons */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Global Search Trigger */}
          <button
            type="button"
            onClick={openSearch}
            aria-label="Open search dialog"
            className="border-border bg-surface-2 text-muted hover:border-text-secondary/40 hover:text-text focus-visible:ring-primary flex min-h-[36px] cursor-pointer items-center gap-2 rounded-[var(--radius-button)] border px-2.5 py-1.5 text-xs transition-colors focus-visible:ring-1 focus-visible:outline-none"
          >
            <Search className="text-muted h-3.5 w-3.5" />
            <span className="hidden text-[11px] sm:inline">
              Search titles...
            </span>
            <kbd className="border-border bg-surface py-0.2 text-muted hidden items-center rounded border px-1 font-mono text-[9px] lg:inline-flex">
              ⌘K
            </kbd>
          </button>

          {/* Notification Button */}
          {currentUser && (
            <button
              type="button"
              aria-label="Notifications"
              className="border-border bg-surface-2 text-text-secondary hover:bg-elevated hover:text-text focus-visible:ring-primary relative flex h-9 min-h-[36px] w-9 min-w-[36px] cursor-pointer items-center justify-center rounded-[var(--radius-button)] border transition-colors focus-visible:ring-1 focus-visible:outline-none"
            >
              <Bell className="h-4 w-4" />
              <span className="bg-primary absolute top-2 right-2 h-1.5 w-1.5 rounded-full" />
            </button>
          )}

          {/* Theme Customizer Switcher */}
          <ThemeSwitcher />

          {/* User Avatar Menu or Log in / Sign up buttons */}
          {currentUser ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="User profile menu"
                  className="focus-visible:ring-primary cursor-pointer rounded-[var(--radius-button)] p-0.5 focus:outline-none focus-visible:ring-2"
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
            <div className="flex items-center gap-1.5">
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/signup">
                <Button variant="default" size="sm">
                  Sign up
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
