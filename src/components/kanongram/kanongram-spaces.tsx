"use client";

import * as React from "react";
import Link from "next/link";
import { Rss, Swords, Sparkles, Users2, type LucideIcon } from "lucide-react";
import { usePlatformFeatures } from "@/components/ui/covers-context";
import { cn } from "@/lib/utils";

export type KanongramSpace = "feed" | "arena" | "vibe" | "clubs";

interface SpaceDef {
  key: KanongramSpace;
  label: string;
  href: string;
  icon: LucideIcon;
}

const SPACES: SpaceDef[] = [
  { key: "feed", label: "Feed", href: "/kanongram", icon: Rss },
  { key: "arena", label: "Arena", href: "/kanongram/arena", icon: Swords },
  { key: "vibe", label: "Vibe", href: "/kanongram/vibe", icon: Sparkles },
  { key: "clubs", label: "Clubs", href: "/kanongram/clubs", icon: Users2 },
];

/** Which spaces show, given the platform switches. Pure. */
export function visibleSpaces(features: {
  arena?: boolean;
  vibe?: boolean;
  clubs?: boolean;
}): KanongramSpace[] {
  const on = SPACES.filter(
    (s) => s.key === "feed" || Boolean(features[s.key as "arena"])
  ).map((s) => s.key);
  return on.length > 1 ? on : [];
}

/**
 * Small link row for the Kanongram spaces (Arena, Vibe, Clubs). Renders
 * nothing when every space is switched off.
 */
export function KanongramSpaces({
  active,
  className,
}: {
  active: KanongramSpace;
  className?: string;
}) {
  const features = usePlatformFeatures();
  const keys = visibleSpaces(features);
  if (keys.length === 0) return null;
  return (
    <nav
      aria-label="Kanongram spaces"
      className={cn(
        "flex scrollbar-none gap-2 overflow-x-auto overflow-y-hidden pb-1",
        className
      )}
    >
      {SPACES.filter((s) => keys.includes(s.key)).map((s) => {
        const Icon = s.icon;
        const isActive = s.key === active;
        return (
          <Link
            key={s.key}
            href={s.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2",
              isActive
                ? "border-primary bg-accent-soft text-accent-fg"
                : "border-border-strong text-text-secondary hover:border-border-hover hover:text-text"
            )}
          >
            <Icon aria-hidden="true" className="h-4 w-4" />
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}
