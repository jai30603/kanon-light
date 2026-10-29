"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { sanitizeNextParam } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LogIn, Sparkles } from "lucide-react";

export interface RequireAuthContextValue {
  isAuthenticated: boolean;
  requireAuth: (action: () => void, customNext?: string) => void;
  openAuthDialog: (customNext?: string) => void;
  closeAuthDialog: () => void;
}

const RequireAuthContext = React.createContext<RequireAuthContextValue | null>(
  null
);

export function RequireAuthProvider({
  isAuthenticated,
  children,
}: {
  isAuthenticated: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = React.useState(false);
  const [targetNext, setTargetNext] = React.useState<string>("");

  const openAuthDialog = React.useCallback(
    (customNext?: string) => {
      const safe = sanitizeNextParam(customNext || pathname);
      setTargetNext(safe);
      setIsOpen(true);
    },
    [pathname]
  );

  const closeAuthDialog = React.useCallback(() => {
    setIsOpen(false);
  }, []);

  const requireAuth = React.useCallback(
    (action: () => void, customNext?: string) => {
      if (isAuthenticated) {
        action();
      } else {
        openAuthDialog(customNext);
      }
    },
    [isAuthenticated, openAuthDialog]
  );

  const safeNext = sanitizeNextParam(targetNext || pathname);
  const loginHref = `/login?next=${encodeURIComponent(safeNext)}`;
  const signupHref = `/signup?next=${encodeURIComponent(safeNext)}`;

  return (
    <RequireAuthContext.Provider
      value={{
        isAuthenticated,
        requireAuth,
        openAuthDialog,
        closeAuthDialog,
      }}
    >
      {children}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="border-border bg-surface max-w-sm overflow-hidden p-6 text-center sm:rounded-2xl">
          <div className="bg-accent-soft border-primary/30 text-accent-fg mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border">
            <Sparkles className="h-6 w-6" />
          </div>
          <DialogHeader className="text-center">
            <DialogTitle className="font-heading text-text text-center text-lg font-bold">
              Log in to continue
            </DialogTitle>
            <DialogDescription className="text-muted text-center text-xs">
              Join the Kanon Light community to rate verdicts, track your
              library, share reviews, and follow friends.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex flex-col gap-2.5">
            <Button
              asChild
              variant="primary"
              size="default"
              className="w-full rounded-full"
            >
              <Link href={loginHref} onClick={() => setIsOpen(false)}>
                <LogIn className="mr-2 h-4 w-4" />
                Log In
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="default"
              className="w-full rounded-full"
            >
              <Link href={signupHref} onClick={() => setIsOpen(false)}>
                Sign Up
              </Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </RequireAuthContext.Provider>
  );
}

export function useRequireAuth(): RequireAuthContextValue {
  const context = React.useContext(RequireAuthContext);
  if (!context) {
    return {
      isAuthenticated: false,
      requireAuth: (action: () => void) => action(),
      openAuthDialog: () => {},
      closeAuthDialog: () => {},
    };
  }
  return context;
}
