"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useGlobalSearch } from "@/components/layout/global-search";
import { Compass, Grid, Search, Bookmark, User } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileTabBar() {
  const pathname = usePathname();
  const { openSearch } = useGlobalSearch();

  const tabs = [
    { label: "Explore", href: "/", icon: Compass, exact: true },
    { label: "Browse", href: "/browse", icon: Grid },
    { label: "Search", action: openSearch, icon: Search },
    { label: "Library", href: "/library", icon: Bookmark },
    { label: "Profile", href: "/u/kanon_pilot", icon: User },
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
                className="text-muted hover:text-text flex flex-1 cursor-pointer flex-col items-center justify-center py-1 transition-colors focus:outline-none"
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
              className={cn(
                "flex flex-1 flex-col items-center justify-center py-1 transition-colors focus:outline-none",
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
