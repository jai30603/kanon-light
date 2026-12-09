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
      className="border-border/80 bg-surface/90 pb-safe fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-xl md:hidden print:hidden"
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
                "focus-visible:ring-ring flex min-h-[44px] flex-1 flex-col items-center justify-center rounded-xl py-1 transition-all focus:outline-none focus-visible:ring-2",
                isActive
                  ? "text-accent-fg font-semibold"
                  : "text-muted hover:text-text"
              )}
            >
              {tab.imageIcon ? (
                <div className="relative h-4 w-4 shrink-0">
                  <Image
                    src={tab.imageIcon}
                    alt={tab.label}
                    width={16}
                    height={16}
                    unoptimized
                    className={cn(
                      "h-full w-full object-contain transition-opacity",
                      isActive ? "opacity-100" : "opacity-60"
                    )}
                  />
                </div>
              ) : (
                <Icon className="h-4 w-4" />
              )}
              <span className="mt-1 text-[10px]">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
