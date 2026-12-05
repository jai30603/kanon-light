"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { Search, User, Bookmark, Settings, LogOut } from "lucide-react";
import { SessionUser, UserProfile } from "@/lib/types";
import { logoutAction } from "@/features/auth/actions";

import { BrandLogo, BrandMark } from "@/components/ui/brand-logo";
import { NotificationBell } from "@/components/notifications/notification-bell";

export interface HeaderProps {
  currentUser?: SessionUser | UserProfile | null;
}

export function Header({ currentUser }: HeaderProps) {
  const router = useRouter();
  const { openSearch } = useGlobalSearch();
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutAction();
    } catch {
      router.push("/login");
    }
  }

  return (
    <header className="border-border bg-surface sticky top-0 z-40 w-full border-b print:hidden">
      <div className="mx-auto flex h-16 w-full items-center justify-between px-3 sm:px-6">
        {/* Left: Mobile-only Logo or Desktop Page Context */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Compact mark on small mobile (<640px), full sm logo on 640px-767px */}
          <Link
            href="/"
            aria-label="Kanon Light Home"
            className="focus-visible:ring-ring flex min-h-11 min-w-11 items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 sm:hidden"
          >
            <BrandMark size={28} />
          </Link>
          <div className="hidden sm:block md:hidden">
            <BrandLogo size="sm" href="/" />
          </div>
        </div>

        {/* Right: Search, Notification, Theme Switcher, Avatar / Auth Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Global Search Trigger */}
          <button
            type="button"
            onClick={openSearch}
            aria-label="Open search dialog"
            className="border-border bg-surface-2 text-muted hover:border-text-secondary/40 hover:text-text focus-visible:ring-ring flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-0 text-xs transition-all focus-visible:ring-2 focus-visible:outline-none sm:min-h-9 sm:min-w-0 sm:px-3.5 sm:py-1.5"
          >
            <Search className="text-muted h-3.5 w-3.5" />
            <span className="hidden text-[11px] sm:inline">
              Search titles...
            </span>
            <kbd className="border-border bg-surface text-muted hidden items-center rounded-md border px-1.5 py-0.5 font-mono text-[9px] lg:inline-flex">
              ⌘K
            </kbd>
          </button>

          {/* Notification Bell with Dropdown Inbox & Realtime Indicator */}
          {currentUser && (
            <NotificationBell currentUsername={currentUser.username} />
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
        </div>
      </div>
    </header>
  );
}
