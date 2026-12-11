"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePlatformFeatures } from "@/components/ui/covers-context";
import { getCollectionsHubLinks } from "@/features/navigation/rules";
import { cn } from "@/lib/utils";

/**
 * Section links shared by /collections, /library and /tiers
 * (docs/NAVIGATION_MAP.md, section 5). Renders nothing when only
 * Discover would show (guests with tier lists off).
 */
export function CollectionsHubNav({
  username,
  className,
}: {
  username?: string | null;
  className?: string;
}) {
  const pathname = usePathname();
  const features = usePlatformFeatures();
  const links = getCollectionsHubLinks(username, features);
  if (links.length < 2) return null;

  return (
    <nav
      aria-label="Collections sections"
      className={cn(
        "flex scrollbar-none gap-2 overflow-x-auto overflow-y-hidden pb-1",
        className
      )}
    >
      {links.map((link) => {
        const Icon = link.icon;
        const base = link.href.split("?")[0];
        const isActive =
          base === "/collections"
            ? pathname === "/collections"
            : !link.href.includes("?") &&
              (pathname === base || pathname.startsWith(`${base}/`));
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2",
              isActive
                ? "border-primary bg-accent-soft text-accent-fg"
                : "border-border-strong text-text-secondary hover:border-border-hover hover:text-text"
            )}
          >
            <Icon aria-hidden="true" className="h-4 w-4" />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
