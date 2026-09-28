"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useGlobalSearch } from "@/components/layout/global-search";
import { Compass, Grid, Search, Bookmark, User, LogIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { SessionUser, UserProfile } from "@/lib/types";

export interface MobileTabBarProps {
  currentUser?: SessionUser | UserProfile | null;
}

export function MobileTabBar({ currentUser }: MobileTabBarProps) {
  const pathname = usePathname();
  const { openSearch } = useGlobalSearch();

  const profileHref = currentUser ? `/u/${currentUser.username}` : "/login";
  const profileLabel = currentUser ? "Profile" : "Log In";
  const ProfileIcon = currentUser ? User : LogIn;

  const tabs = [
    { label: "Explore", href: "/", icon: Compass, exact: true },
    { label: "Browse", href: "/browse", icon: Grid },
    { label: "Search", action: openSearch, icon: Search },
    { label: "Library", href: "/library", icon: Bookmark },
    { label: profileLabel, href: profileHref, icon: ProfileIcon },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="border-border bg-surface/95 pb-safe fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md md:hidden"
    >
      <div className="flex h-14 items-center justify-around px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            tab.href &&
            (tab.exact ? pathname === tab.href : pathname.startsWith(tab.href));

          if (tab.action) {
            return (
              <button
                key={tab.label}
                type="button"
                onClick={tab.action}
                aria-label="Open global search"
                className="text-muted hover:text-text focus-visible:ring-primary flex min-h-[44px] flex-1 cursor-pointer flex-col items-center justify-center rounded py-1 transition-colors focus:outline-none focus-visible:ring-1"
              >
                <Icon className="h-4 w-4" />
                <span className="mt-1 text-[10px] font-medium">
                  {tab.label}
                </span>
              </button>
            );
          }

          return (
            <Link
              key={tab.label}
              href={tab.href!}
              aria-label={tab.label}
              className={cn(
                "focus-visible:ring-primary flex min-h-[44px] flex-1 flex-col items-center justify-center rounded py-1 transition-colors focus:outline-none focus-visible:ring-1",
                isActive
                  ? "text-primary font-semibold"
                  : "text-muted hover:text-text"
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="mt-1 text-[10px]">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
