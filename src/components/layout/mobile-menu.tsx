"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { LogIn, LogOut, Menu, Settings, User, UserPlus, X } from "lucide-react";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import {
  getAccountMenuLinks,
  getMobileDrawerLinks,
  isNavLinkActive,
} from "@/features/navigation/rules";
import { usePlatformFeatures } from "@/components/ui/covers-context";
import { logoutAction } from "@/features/auth/actions";
import { cn } from "@/lib/utils";
import type { SessionUser, UserProfile } from "@/lib/types";

export interface MobileMenuState {
  open: boolean;
  /** The pathname the state was last synced with. */
  path: string;
}

/**
 * Closes the menu when the route changes. Returns the same object when
 * nothing changes, so the caller can compare by reference during render.
 */
export function syncMobileMenuWithPath(
  state: MobileMenuState,
  pathname: string
): MobileMenuState {
  if (state.path === pathname) return state;
  return { open: false, path: pathname };
}

/** Tailwind md breakpoint (48rem). */
export const MD_UP_QUERY = "(min-width: 48rem)";

const drawerLink =
  "focus-visible:ring-ring text-text-soft hover:bg-surface-2 hover:text-text flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2";

export interface MobileMenuPanelProps {
  currentUser?: SessionUser | UserProfile | null;
  academyEnabled?: boolean;
  badgesEnabled?: boolean;
  pathname: string;
  isLoggingOut?: boolean;
  onNavigate?: () => void;
  onLogout?: () => void;
}

/** Drawer body: nav items, account links and the theme switcher. */
export function MobileMenuPanel({
  currentUser,
  academyEnabled = false,
  badgesEnabled = false,
  pathname,
  isLoggingOut = false,
  onNavigate,
  onLogout,
}: MobileMenuPanelProps) {
  const isAuthenticated = Boolean(currentUser);
  const isAdmin = currentUser?.role === "admin";
  const features = usePlatformFeatures();
  // The bottom bar has Explore, Browse, Kanongram and Collections; the drawer
  // adds Season and Taste Circle (docs/NAVIGATION_MAP.md, section 7).
  const navLinks = getMobileDrawerLinks(isAuthenticated, features);
  const accountLinks = getAccountMenuLinks(features, {
    isAdmin,
    academyEnabled,
    badgesEnabled,
  });

  return (
    <div className="flex flex-col gap-[18px]">
      {navLinks.length > 0 && (
        <nav aria-label="Menu navigation">
          <ul className="flex flex-col gap-0.5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = isNavLinkActive(pathname, link);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      drawerLink,
                      isActive &&
                        "bg-primary/10 text-accent-fg hover:bg-primary/10 hover:text-accent-fg"
                    )}
                  >
                    <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
                    <span>{link.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <section
        aria-label="Account"
        className={cn(
          "flex flex-col gap-0.5",
          navLinks.length > 0 && "border-border border-t pt-4"
        )}
      >
        {currentUser ? (
          <>
            <Link
              href={`/u/${currentUser.username}`}
              onClick={onNavigate}
              className={drawerLink}
            >
              <User aria-hidden="true" className="h-[18px] w-[18px]" />
              <span>Profile</span>
            </Link>
            {accountLinks.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onNavigate}
                  className={drawerLink}
                >
                  <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
            <Link href="/settings" onClick={onNavigate} className={drawerLink}>
              <Settings aria-hidden="true" className="h-[18px] w-[18px]" />
              <span>Settings</span>
            </Link>
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              className={cn(
                drawerLink,
                "text-danger hover:text-danger cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
              )}
            >
              <LogOut aria-hidden="true" className="h-[18px] w-[18px]" />
              <span>{isLoggingOut ? "Logging out..." : "Log out"}</span>
            </button>
          </>
        ) : (
          <>
            <Link href="/login" onClick={onNavigate} className={drawerLink}>
              <LogIn aria-hidden="true" className="h-[18px] w-[18px]" />
              <span>Log in</span>
            </Link>
            <Link href="/signup" onClick={onNavigate} className={drawerLink}>
              <UserPlus aria-hidden="true" className="h-[18px] w-[18px]" />
              <span>Sign up</span>
            </Link>
          </>
        )}
      </section>

      <section
        aria-label="Appearance"
        className="border-border flex min-h-11 items-center justify-between gap-3 border-t px-3 pt-4"
      >
        <span className="text-text-soft text-sm font-semibold">Theme</span>
        <ThemeSwitcher className="h-11 w-11" />
      </section>
    </div>
  );
}

export interface MobileMenuProps {
  currentUser?: SessionUser | UserProfile | null;
  academyEnabled?: boolean;
  badgesEnabled?: boolean;
}

/**
 * Below md: a menu button that opens a right-hand drawer. Radix Dialog gives
 * the focus trap, Escape to close and focus return to the button.
 */
export function MobileMenu({
  currentUser,
  academyEnabled = false,
  badgesEnabled = false,
}: MobileMenuProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = React.useState<MobileMenuState>({
    open: false,
    path: pathname,
  });
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  // Close on route change (adjusting state during render, no effect).
  const synced = syncMobileMenuWithPath(state, pathname);
  if (synced !== state) setState(synced);

  // The drawer is hidden from md up; close it there so Radix's scroll lock and
  // aria-hidden don't stay on an invisible dialog after a resize or rotation.
  React.useEffect(() => {
    if (!synced.open) return;
    const query = window.matchMedia(MD_UP_QUERY);
    const closeAtMd = () => {
      if (query.matches) setState((s) => ({ ...s, open: false }));
    };
    closeAtMd();
    query.addEventListener("change", closeAtMd);
    return () => query.removeEventListener("change", closeAtMd);
  }, [synced.open]);

  const close = () => setState({ open: false, path: pathname });

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutAction();
    } catch {
      router.push("/login");
    }
  }

  return (
    <DialogPrimitive.Root
      open={synced.open}
      onOpenChange={(open) => setState({ open, path: pathname })}
    >
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="Open menu"
          className="border-border-strong bg-surface-2 text-text hover:bg-elevated focus-visible:ring-ring flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border transition-colors focus:outline-none focus-visible:ring-2 md:hidden"
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bg-background-deep/80 fixed inset-0 z-50 backdrop-blur-sm md:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="border-border-strong bg-surface pb-safe shadow-overlay fixed inset-y-0 right-0 z-50 flex w-[min(340px,88vw)] flex-col gap-4 overflow-y-auto border-l px-5 pt-[max(env(safe-area-inset-top,0px),20px)] focus:outline-none md:hidden"
        >
          <div className="flex items-center justify-between gap-3">
            <DialogPrimitive.Title className="font-heading text-text text-base font-bold">
              Menu
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close menu"
              className="text-text-secondary hover:bg-surface-2 hover:text-text focus-visible:ring-ring flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full transition-colors focus:outline-none focus-visible:ring-2"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>
          <MobileMenuPanel
            currentUser={currentUser}
            academyEnabled={academyEnabled}
            badgesEnabled={badgesEnabled}
            pathname={pathname}
            isLoggingOut={isLoggingOut}
            onNavigate={close}
            onLogout={handleLogout}
          />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
