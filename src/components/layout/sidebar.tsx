"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Compass,
  Grid,
  Rss,
  Bookmark,
  ShieldCheck,
  Settings,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { SessionUser, UserProfile } from "@/lib/types";

export interface SidebarProps {
  currentUser?: SessionUser | UserProfile | null;
}

export function Sidebar({ currentUser }: SidebarProps) {
  const pathname = usePathname();

  const isAdmin = currentUser?.role === "admin";

  const navLinks = [
    { label: "Overview", href: "/", icon: Compass, exact: true },
    { label: "Browse", href: "/browse", icon: Grid },
    { label: "Kanongram", href: "/kanongram", icon: Rss },
    { label: "Library", href: "/library", icon: Bookmark },
    ...(isAdmin ? [{ label: "Admin", href: "/admin", icon: ShieldCheck }] : []),
  ];

  return (
    <TooltipProvider delayDuration={200}>
      <aside className="border-border bg-surface sticky top-0 z-30 hidden h-screen shrink-0 flex-col justify-between border-r transition-all md:flex md:w-16 md:p-3 lg:w-64 lg:p-5">
        <div className="flex flex-col gap-6">
          {/* Logo Area */}
          <div className="flex items-center justify-center lg:justify-start">
            {/* Desktop Full Logo */}
            <div className="hidden lg:block">
              <BrandLogo size="md" href="/" />
            </div>

            {/* Tablet Compact Squircle Mark */}
            <Link
              href="/"
              className="focus-visible:ring-primary flex h-10 w-10 items-center justify-center rounded-xl transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 lg:hidden"
              aria-label="Kanon Light Home"
            >
              <Image
                src="/kanongram-logo.png"
                alt="Kanon Light Emblem"
                width={36}
                height={36}
                unoptimized
                priority
                className="h-9 w-9 object-contain"
              />
            </Link>
          </div>

          {/* Navigation Items */}
          <nav className="flex flex-col gap-1.5" aria-label="Main Navigation">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = link.exact
                ? pathname === link.href
                : pathname.startsWith(link.href);

              const navItem = (
                <Link
                  href={link.href}
                  className={cn(
                    "focus-visible:ring-primary flex items-center transition-all select-none focus:outline-none focus-visible:ring-2",
                    // Tablet icon-only sizing
                    "md:h-10 md:w-10 md:justify-center md:rounded-full",
                    // Desktop full pill sizing
                    "lg:h-11 lg:w-full lg:justify-start lg:gap-3.5 lg:px-4",
                    isActive
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "text-text-secondary hover:bg-surface-2 hover:text-text font-medium"
                  )}
                  aria-label={link.label}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="hidden text-sm lg:inline">{link.label}</span>
                </Link>
              );

              return (
                <div key={link.href}>
                  {/* Tablet Tooltip wrapper */}
                  <div className="lg:hidden">
                    <Tooltip>
                      <TooltipTrigger asChild>{navItem}</TooltipTrigger>
                      <TooltipContent side="right">
                        <span>{link.label}</span>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  {/* Desktop Direct link */}
                  <div className="hidden lg:block">{navItem}</div>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom: Secondary Links (Settings) */}
        <div className="border-border/60 flex flex-col gap-1 border-t pt-3">
          <Link
            href="/settings"
            className={cn(
              "focus-visible:ring-primary flex items-center transition-all focus:outline-none focus-visible:ring-2",
              "md:h-10 md:w-10 md:justify-center md:rounded-full",
              "lg:h-10 lg:w-full lg:justify-start lg:gap-3.5 lg:px-4",
              pathname.startsWith("/settings")
                ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                : "text-text-secondary hover:bg-surface-2 hover:text-text font-medium"
            )}
            aria-label="Settings"
          >
            <Settings className="h-5 w-5 shrink-0" />
            <span className="hidden text-sm lg:inline">Settings</span>
          </Link>
        </div>
      </aside>
    </TooltipProvider>
  );
}
