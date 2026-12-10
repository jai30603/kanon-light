"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { LayoutGrid, X } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { usePlatformFeatures } from "@/components/ui/covers-context";
import {
  BROWSE_MENU_PATHS,
  getBrowseMenuLinks,
  type NavLinkItem,
} from "@/features/navigation/rules";
import { cn } from "@/lib/utils";

/** Whether the current page belongs to the Browse menu. Pure. */
export function isBrowseMenuActive(pathname: string | null | undefined) {
  if (!pathname) return false;
  return BROWSE_MENU_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
}

export interface BrowseMenuPanelProps {
  links: NavLinkItem[];
  onNavigate?: () => void;
}

/** The grid of Browse tiles, shared by the desktop popover and the mobile sheet. */
export function BrowseMenuPanel({ links, onNavigate }: BrowseMenuPanelProps) {
  return (
    <nav aria-label="Browse">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                onClick={onNavigate}
                className="border-border bg-surface-2 text-text-soft hover:border-border-hover hover:text-text focus-visible:ring-ring flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-center text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2"
              >
                <Icon aria-hidden="true" className="text-accent-fg h-5 w-5" />
                <span>{link.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Desktop header button that opens the Browse tiles in a popover. */
export function BrowseMenu({ isAuthenticated }: { isAuthenticated: boolean }) {
  const pathname = usePathname();
  const features = usePlatformFeatures();
  const [open, setOpen] = React.useState(false);
  const links = getBrowseMenuLinks(isAuthenticated, features);
  const isActive = isBrowseMenuActive(pathname);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Browse"
              data-active={isActive ? "true" : undefined}
              className={cn(
                "focus-visible:outline-ring flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-sm font-semibold whitespace-nowrap transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2",
                isActive
                  ? "bg-primary/10 text-accent-fg ring-accent-fg/35 glow-soft gap-2 px-3.5 ring-1 ring-inset"
                  : "text-text-secondary hover:bg-glass hover:text-text px-0 hover:-translate-y-px"
              )}
            >
              <LayoutGrid
                aria-hidden="true"
                className={cn("shrink-0", isActive ? "h-4 w-4" : "h-5 w-5")}
                strokeWidth={2}
              />
              {isActive && <span>Browse</span>}
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={8}>
          Browse
        </TooltipContent>
      </Tooltip>
      <PopoverContent align="center" sideOffset={10} className="w-[360px]">
        <BrowseMenuPanel links={links} onNavigate={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

/** Mobile bottom-bar Browse tab: opens the same tiles in a bottom sheet. */
export function BrowseMenuSheet({
  isAuthenticated,
  trigger,
}: {
  isAuthenticated: boolean;
  trigger: React.ReactNode;
}) {
  const features = usePlatformFeatures();
  const [open, setOpen] = React.useState(false);
  const links = getBrowseMenuLinks(isAuthenticated, features);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bg-background-deep/80 fixed inset-0 z-50 backdrop-blur-sm md:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="border-border-strong bg-surface shadow-overlay fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col gap-4 overflow-y-auto rounded-t-[var(--radius-hero)] border-t px-5 pt-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] focus:outline-none md:hidden"
        >
          <div className="flex items-center justify-between gap-3">
            <DialogPrimitive.Title className="font-heading text-text text-base font-bold">
              Browse
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close browse menu"
              className="text-text-secondary hover:bg-surface-2 hover:text-text focus-visible:ring-ring flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full transition-colors focus:outline-none focus-visible:ring-2"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>
          <BrowseMenuPanel links={links} onNavigate={() => setOpen(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
