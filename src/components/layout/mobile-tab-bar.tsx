"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { SessionUser } from "@/lib/types";
import { getMobileTabs } from "@/features/navigation/rules";

export interface MobileTabBarProps {
  currentUser?: SessionUser | null;
}

export function MobileTabBar({ currentUser }: MobileTabBarProps) {
  const pathname = usePathname();

  const tabs = getMobileTabs(Boolean(currentUser), currentUser?.username);

  return (
    <nav
      aria-label="Mobile Navigation"
      className="border-border bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t pt-2 pb-[calc(8px+env(safe-area-inset-bottom,0px))] backdrop-blur-[14px] md:hidden print:hidden"
    >
      <div className="flex items-center justify-around px-2">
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
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "focus-visible:ring-ring flex min-h-12 min-w-14 flex-1 flex-col items-center justify-center gap-[3px] rounded-xl px-1.5 py-1 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2",
                isActive
                  ? "text-accent-fg"
                  : "text-text-secondary hover:text-text"
              )}
            >
              {tab.imageIcon ? (
                <div className="relative h-[22px] w-[22px] shrink-0">
                  <Image
                    src={tab.imageIcon}
                    alt={tab.label}
                    width={22}
                    height={22}
                    unoptimized
                    className={cn(
                      "h-full w-full object-contain transition-opacity",
                      isActive ? "opacity-100" : "opacity-60"
                    )}
                  />
                </div>
              ) : (
                <Icon aria-hidden="true" className="h-[22px] w-[22px]" />
              )}
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
