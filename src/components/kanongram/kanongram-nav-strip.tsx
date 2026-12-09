"use client";

import * as React from "react";
import {
  Rss,
  MessageCircle,
  Users,
  Newspaper,
  Tv,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/components/motion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export type KanongramTab =
  "community" | "chats" | "people" | "news" | "trailers";

export interface KanongramNavStripProps {
  activeTab: KanongramTab;
  onTabChange: (tab: KanongramTab) => void;
  isAuthenticated: boolean;
  hasUnreadChats?: boolean;
  unreadChatsCount?: number;
  hasNewTrailers?: boolean;
}

interface StripItemDef {
  tab: KanongramTab;
  label: string;
  icon: LucideIcon;
  authOnly?: boolean;
}

const STRIP_ITEMS: StripItemDef[] = [
  { tab: "community", label: "Kanongram", icon: Rss },
  { tab: "chats", label: "Chats", icon: MessageCircle, authOnly: true },
  { tab: "people", label: "People", icon: Users, authOnly: true },
  { tab: "news", label: "News", icon: Newspaper },
  { tab: "trailers", label: "Trailers", icon: Tv },
];

export function KanongramNavStrip({
  activeTab,
  onTabChange,
  isAuthenticated,
  hasUnreadChats = false,
  unreadChatsCount = 0,
  hasNewTrailers = false,
}: KanongramNavStripProps) {
  const prefersReduced = usePrefersReducedMotion();

  const visibleItems = STRIP_ITEMS.filter(
    (item) => !item.authOnly || isAuthenticated
  );

  return (
    <TooltipProvider delayDuration={150}>
      <nav
        aria-label="Kanongram sections"
        className="bg-background/95 sticky top-0 z-20 -mx-1 px-1 pt-1 pb-3 backdrop-blur-md sm:mx-0 sm:px-0"
      >
        <div className="glass flex items-center justify-between gap-1 rounded-[var(--radius-card)] border p-1.5 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs sm:justify-start sm:gap-1.5">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.tab;
            const showChatDot =
              item.tab === "chats" && (hasUnreadChats || unreadChatsCount > 0);
            const showTrailerDot = item.tab === "trailers" && hasNewTrailers;

            const buttonEl = (
              <button
                type="button"
                onClick={() => onTabChange(item.tab)}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-ring relative flex cursor-pointer items-center justify-center transition-all select-none focus:outline-none focus-visible:ring-2",
                  // Mobile: touch target >= 44px icon-only
                  "min-h-[44px] min-w-[44px] flex-1 rounded-full p-2.5 sm:flex-initial",
                  // Desktop: icon + text pill
                  "sm:min-h-[40px] sm:gap-2 sm:px-4 sm:py-2",
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                    : "text-text-secondary hover:bg-surface-2 hover:text-text font-medium"
                )}
              >
                {/* Active motion indicator pill */}
                {isActive && (
                  <motion.div
                    layoutId={
                      prefersReduced ? undefined : "kanongram-active-strip-pill"
                    }
                    className="absolute inset-0 -z-0 rounded-full"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                  />
                )}

                {/* Icon with interactive pop */}
                <motion.div
                  whileTap={prefersReduced ? undefined : { scale: 0.88 }}
                  className="relative z-10 shrink-0"
                >
                  <Icon className="h-4 w-4" />
                </motion.div>

                {/* Label (hidden on mobile, visible on desktop) */}
                <span className="relative z-10 hidden text-xs font-semibold sm:inline sm:text-sm">
                  {item.label}
                </span>

                {/* Unread chats indicator */}
                {showChatDot && (
                  <span
                    className={cn(
                      "relative z-10 flex items-center justify-center rounded-full font-mono font-bold",
                      unreadChatsCount > 0
                        ? "py-0.2 px-1.5 text-[9px] " +
                            (isActive
                              ? "bg-primary-foreground text-primary"
                              : "bg-primary text-primary-foreground")
                        : "h-2 w-2 " +
                            (isActive
                              ? "bg-primary-foreground"
                              : "bg-accent-fg")
                    )}
                    aria-label={
                      unreadChatsCount > 0
                        ? `${unreadChatsCount} unread message requests`
                        : "Unread messages"
                    }
                  >
                    {unreadChatsCount > 0 ? unreadChatsCount : null}
                  </span>
                )}

                {/* New release trailers indicator */}
                {showTrailerDot && !isActive && (
                  <span
                    className="bg-accent-fg relative z-10 h-1.5 w-1.5 rounded-full"
                    aria-label="New release trailers available"
                  />
                )}
              </button>
            );

            return (
              <div key={item.tab} className="flex-1 sm:flex-initial">
                {/* Tooltip on mobile to provide clear accessible discovery */}
                <div className="sm:hidden">
                  <Tooltip>
                    <TooltipTrigger asChild>{buttonEl}</TooltipTrigger>
                    <TooltipContent side="bottom">
                      <span>{item.label}</span>
                    </TooltipContent>
                  </Tooltip>
                </div>

                {/* Desktop renders button directly with label */}
                <div className="hidden sm:block">{buttonEl}</div>
              </div>
            );
          })}
        </div>
      </nav>
    </TooltipProvider>
  );
}
