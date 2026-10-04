"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Grid, Bookmark, User, LogIn, Rss } from "lucide-react";
import { cn } from "@/lib/utils";
import { SessionUser } from "@/lib/types";

export interface MobileTabBarProps {
  currentUser?: SessionUser | null;
}

export function MobileTabBar({ currentUser }: MobileTabBarProps) {
  const pathname = usePathname();

  const profileHref = currentUser ? `/u/${currentUser.username}` : "/login";
  const profileLabel = currentUser ? "Profile" : "Log In";
  const ProfileIcon = currentUser ? User : LogIn;

  const tabs = [
    { label: "Explore", href: "/", icon: Compass, exact: true },
    { label: "Browse", href: "/browse", icon: Grid },
    { label: "Kanongram", href: "/kanongram", icon: Rss },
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
          const isActive = tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.label}
              href={tab.href}
              aria-label={tab.label}
              className={cn(
                "focus-visible:ring-primary flex min-h-[44px] flex-1 flex-col items-center justify-center rounded-none py-1 transition-colors focus:outline-none focus-visible:ring-1",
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
