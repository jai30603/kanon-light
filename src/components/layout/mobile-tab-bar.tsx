"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { SessionUser } from "@/lib/types";
import { getMobileTabs, isNavLinkActive } from "@/features/navigation/rules";
import {
  BrowseMenuSheet,
  isBrowseMenuActive,
} from "@/components/layout/browse-menu";

export interface MobileTabBarProps {
  currentUser?: SessionUser | null;
}

const tabClass =
  "focus-visible:ring-ring flex min-h-12 min-w-14 flex-1 cursor-pointer flex-col items-center justify-center gap-[3px] rounded-xl px-1.5 py-1 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2";

export function MobileTabBar({ currentUser }: MobileTabBarProps) {
  const pathname = usePathname();
  const isAuthenticated = Boolean(currentUser);
  const tabs = getMobileTabs(isAuthenticated, currentUser?.username);

  return (
    <nav
      aria-label="Mobile Navigation"
      className="glass-strong fixed inset-x-0 bottom-0 z-40 border-t pt-2 pb-[calc(8px+env(safe-area-inset-bottom,0px))] backdrop-blur-[14px] md:hidden print:hidden"
    >
      <div className="flex items-center justify-around px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.opensBrowseMenu
            ? isBrowseMenuActive(pathname)
            : isNavLinkActive(pathname, tab);
          const className = cn(
            tabClass,
            isActive
              ? "text-accent-fg bg-primary/10"
              : "text-text-secondary hover:text-text"
          );
          const content = (
            <>
              <Icon aria-hidden="true" className="h-[22px] w-[22px]" />
              <span>{tab.label}</span>
            </>
          );

          if (tab.opensBrowseMenu) {
            return (
              <BrowseMenuSheet
                key={tab.label}
                isAuthenticated={isAuthenticated}
                trigger={
                  <button
                    type="button"
                    aria-label={tab.label}
                    aria-haspopup="dialog"
                    className={className}
                  >
                    {content}
                  </button>
                }
              />
            );
          }

          return (
            <Link
              key={tab.label}
              href={tab.href}
              aria-label={tab.label}
              aria-current={isActive ? "page" : undefined}
              className={className}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
