"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, LogOut, Clock, FileText } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/ui/brand-logo";
import { logoutAction } from "@/features/auth/actions";
import { useToast } from "@/components/ui/toast";

export interface SuspendedClientViewProps {
  username: string;
  reason: string;
  suspendedAt: Date | string;
  supportContact?: string;
  /** Appeal form, when appeals are switched on. */
  appeal?: React.ReactNode;
}

export function SuspendedClientView({
  username,
  reason,
  suspendedAt,
  supportContact = "",
  appeal = null,
}: SuspendedClientViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const formattedDate = React.useMemo(() => {
    try {
      const d =
        typeof suspendedAt === "string" ? new Date(suspendedAt) : suspendedAt;
      return new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      }).format(d);
    } catch {
      return "Recently";
    }
  }, [suspendedAt]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutAction();
      router.push("/login");
      router.refresh();
    } catch {
      toast({
        title: "Logout Error",
        description: "Failed to log out. Please try again.",
        type: "danger",
      });
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-[80vh] w-full flex-col items-center justify-center p-4">
      <div className="mb-8">
        <BrandLogo size="lg" />
      </div>

      <Card className="glass w-full max-w-lg rounded-[var(--radius-card)] p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-md sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="bg-danger/10 text-danger mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
            <ShieldAlert className="h-8 w-8" />
          </div>

          <h1 className="font-heading text-text text-2xl font-bold sm:text-3xl">
            Your account is suspended
          </h1>
          <p className="text-muted mt-1 font-mono text-xs">@{username}</p>

          <div className="border-border/60 bg-surface-2 mt-6 w-full space-y-3 rounded-xl border p-4 text-left">
            <div className="flex items-start gap-2.5">
              <FileText className="text-muted mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <span className="text-muted block text-xs font-semibold tracking-wider uppercase">
                  Reason for suspension
                </span>
                <p className="text-text mt-1 text-sm leading-relaxed whitespace-pre-wrap">
                  {reason}
                </p>
              </div>
            </div>

            <div className="border-border/40 flex items-center gap-2.5 border-t pt-3">
              <Clock className="text-muted h-4 w-4 shrink-0" />
              <div className="text-muted text-xs">
                <span>Suspended on </span>
                <span className="text-text font-medium">{formattedDate}</span>
              </div>
            </div>
          </div>

          {supportContact ? (
            <p className="text-muted mt-6 text-xs leading-relaxed">
              If you believe this suspension was made in error or would like to
              submit an appeal, please contact{" "}
              <span className="text-text font-semibold">{supportContact}</span>.
            </p>
          ) : null}

          {appeal ? <div className="mt-6 w-full">{appeal}</div> : null}

          <div className="mt-8 flex w-full flex-col gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="border-border hover:bg-surface-2 text-text w-full cursor-pointer rounded-full"
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>{isLoggingOut ? "Logging out..." : "Log out"}</span>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
