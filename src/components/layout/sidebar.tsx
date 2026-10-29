"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Settings,
  ChevronDown,
  LogIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getSidebarNavLinks,
  getKanongramSubLinks,
} from "@/features/navigation/rules";
import { BrandLogo, BrandMark } from "@/components/ui/brand-logo";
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

function SidebarInner({
  currentUser,
  currentTab,
}: {
  currentUser?: SessionUser | UserProfile | null;
  currentTab: string | null;
}) {
  const pathname = usePathname();
  const isAdmin = currentUser?.role === "admin";
  const isAuthenticated = Boolean(currentUser);
  const isKanongram = pathname.startsWith("/kanongram");

  const [userToggledOpen, setUserToggledOpen] = React.useState<boolean | null>(
    null
  );
  // Default to open if on Kanongram or unless user manually collapsed
  const isKanongramOpen = userToggledOpen !== null ? userToggledOpen : true;

  const navLinks = getSidebarNavLinks(isAuthenticated, isAdmin);
  const kanongramSubLinks = getKanongramSubLinks(isAuthenticated);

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

            {/* Tablet Compact Brand Mark */}
            <Link
              href="/"
              className="focus-visible:ring-ring flex h-10 w-10 items-center justify-center rounded-xl transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 lg:hidden"
              aria-label="Kanon Light Home"
            >
              <BrandMark size={32} />
            </Link>
          </div>

          {/* Navigation Items */}
          <nav className="flex flex-col gap-1.5" aria-label="Main Navigation">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isGroup = link.isKanongramGroup;
              const isActive = link.exact
                ? pathname === link.href
                : pathname.startsWith(link.href);

              // 1. Regular link or collapsed tablet link
              const navItem = (
                <Link
                  href={link.href}
                  className={cn(
                    "focus-visible:ring-ring flex items-center transition-all select-none focus:outline-none focus-visible:ring-2",
                    // Tablet icon-only sizing
                    "md:h-10 md:w-10 md:justify-center md:rounded-full",
                    // Desktop full pill sizing
                    "lg:h-11 lg:w-full lg:justify-start lg:gap-3.5 lg:px-4",
                    isActive && (!isGroup || !isKanongramOpen)
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "text-text-secondary hover:bg-surface-2 hover:text-text font-medium"
                  )}
                  aria-label={link.label}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="hidden text-sm lg:inline">{link.label}</span>
                </Link>
              );

              if (!isGroup) {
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
              }

              // 2. Expandable Kanongram Group
              return (
                <div key={link.href} className="flex flex-col">
                  {/* Tablet Icon with Tooltip */}
                  <div className="lg:hidden">
                    <Tooltip>
                      <TooltipTrigger asChild>{navItem}</TooltipTrigger>
                      <TooltipContent side="right">
                        <span>Kanongram</span>
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  {/* Desktop Expandable Group Header */}
                  <div className="hidden lg:block">
                    <div
                      className={cn(
                        "focus-visible:ring-ring flex h-11 w-full items-center justify-between rounded-full px-4 transition-all select-none focus:outline-none focus-visible:ring-2",
                        isActive && !isKanongramOpen
                          ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                          : isActive
                            ? "bg-surface-2 text-text font-semibold"
                            : "text-text-secondary hover:bg-surface-2 hover:text-text font-medium"
                      )}
                    >
                      <Link
                        href="/kanongram"
                        className="flex flex-1 items-center gap-3.5"
                      >
                        <Icon className="h-5 w-5 shrink-0" />
                        <span className="text-sm">{link.label}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setUserToggledOpen(!isKanongramOpen);
                        }}
                        className="text-muted hover:text-text p-1 transition-transform"
                        aria-label="Toggle Kanongram navigation"
                      >
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 transition-transform duration-200",
                            isKanongramOpen ? "rotate-180" : "rotate-0"
                          )}
                        />
                      </button>
                    </div>

                    {/* Sub-items (Community, Chats, Trailers, News) */}
                    {isKanongramOpen && (
                      <div className="border-border/70 mt-1.5 ml-4 flex flex-col gap-1 border-l pl-3">
                        {kanongramSubLinks.map((sub) => {
                          const SubIcon = sub.icon;
                          const effectiveTab = currentTab || "community";
                          const isSubActive =
                            isKanongram && effectiveTab === sub.tab;

                          return (
                            <Link
                              key={sub.tab}
                              href={sub.href}
                              className={cn(
                                "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs transition-colors",
                                isSubActive
                                  ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                                  : "text-text-secondary hover:bg-surface-2 hover:text-text font-medium"
                              )}
                            >
                              <SubIcon className="h-3.5 w-3.5 shrink-0" />
                              <span>{sub.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom: Settings (Auth) or Log In / Sign Up (Guest) */}
        <div className="border-border/60 flex flex-col gap-2 border-t pt-3">
          {currentUser ? (
            <Link
              href="/settings"
              className={cn(
                "focus-visible:ring-ring flex items-center transition-all focus:outline-none focus-visible:ring-2",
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
          ) : (
            <>
              {/* Tablet Icon Button for Log in */}
              <div className="flex flex-col items-center gap-2 lg:hidden">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href={`/login?next=${encodeURIComponent(pathname)}`}
                      className="text-text-secondary hover:bg-surface-2 hover:text-text focus-visible:ring-ring flex h-10 w-10 items-center justify-center rounded-full transition-all focus:outline-none focus-visible:ring-2"
                      aria-label="Log In"
                    >
                      <LogIn className="h-5 w-5" />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="right">Log In</TooltipContent>
                </Tooltip>
              </div>

              {/* Desktop Auth Buttons */}
              <div className="hidden flex-col gap-2 lg:flex">
                <Button
                  asChild
                  variant="primary"
                  size="sm"
                  className="w-full rounded-full font-semibold shadow-xs"
                >
                  <Link href={`/login?next=${encodeURIComponent(pathname)}`}>
                    <LogIn className="mr-2 h-4 w-4" />
                    Log In
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full rounded-full font-medium"
                >
                  <Link href={`/signup?next=${encodeURIComponent(pathname)}`}>
                    Sign Up
                  </Link>
                </Button>
              </div>
            </>
          )}
        </div>
      </aside>
    </TooltipProvider>
  );
}

function SidebarWithParams({
  currentUser,
}: {
  currentUser?: SessionUser | UserProfile | null;
}) {
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab");
  return <SidebarInner currentUser={currentUser} currentTab={currentTab} />;
}

export function Sidebar({ currentUser }: SidebarProps) {
  return (
    <React.Suspense
      fallback={<SidebarInner currentUser={currentUser} currentTab={null} />}
    >
      <SidebarWithParams currentUser={currentUser} />
    </React.Suspense>
  );
}
