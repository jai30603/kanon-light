"use client";

import * as React from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PendingFollowRequest } from "@/features/follows/queries";
import { respondFollowRequestAction } from "@/features/follows/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { UserCheck, Check, X, ShieldAlert, Loader2 } from "lucide-react";
import { logger } from "@/lib/logger";

export interface FollowRequestsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requests: PendingFollowRequest[];
  onRequestHandled?: (requestId: string) => void;
}

export function FollowRequestsDialog({
  open,
  onOpenChange,
  requests: initialRequests,
  onRequestHandled,
}: FollowRequestsDialogProps) {
  const { requireAuth } = useRequireAuth();
  const [requests, setRequests] = React.useState(initialRequests);
  const [processingId, setProcessingId] = React.useState<string | null>(null);

  const handleRespond = (followId: string, accept: boolean) => {
    requireAuth(async () => {
      setProcessingId(followId);
      try {
        const res = await respondFollowRequestAction({ followId, accept });
        if (res.success) {
          setRequests((prev) => prev.filter((r) => r.id !== followId));
          onRequestHandled?.(followId);
        }
      } catch (err) {
        logger.error("Error responding to follow request", err);
      } finally {
        setProcessingId(null);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-surface max-w-sm p-5 sm:max-w-md">
        <DialogHeader className="border-border border-b pb-3 text-left">
          <DialogTitle className="font-heading text-text flex items-center gap-2 text-base font-bold">
            <UserCheck className="text-amber h-4 w-4" />
            <span>Follow Requests</span>
            <span className="text-muted font-mono text-xs">
              ({requests.length})
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[360px] space-y-2.5 overflow-y-auto pt-2">
          {requests.length === 0 ? (
            <div className="text-muted py-8 text-center text-xs">
              <ShieldAlert className="text-muted/60 mx-auto mb-2 h-6 w-6" />
              No pending follow requests at this time.
            </div>
          ) : (
            requests.map((req) => {
              const isBusy = processingId === req.id;
              return (
                <div
                  key={req.id}
                  className="border-border/60 bg-surface-2/40 flex items-center justify-between gap-3 rounded-xl border p-2.5"
                >
                  <Link
                    href={`/u/${req.username}`}
                    onClick={() => onOpenChange(false)}
                    className="flex min-w-0 items-center gap-2.5"
                  >
                    <UserAvatar
                      username={req.username}
                      avatarColor={req.avatarColor}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <span className="text-text hover:text-accent-fg block truncate text-xs font-semibold">
                        {req.displayName || req.username}
                      </span>
                      <span className="text-muted block truncate font-mono text-[11px]">
                        @{req.username}
                      </span>
                    </div>
                  </Link>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {isBusy ? (
                      <Loader2 className="text-muted h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleRespond(req.id, true)}
                          className="h-7 px-2.5 text-xs"
                          aria-label={`Accept follow request from ${req.username}`}
                        >
                          <Check className="mr-1 h-3 w-3" />
                          <span>Accept</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleRespond(req.id, false)}
                          className="hover:border-danger/40 hover:text-danger h-7 px-2 text-xs"
                          aria-label={`Deny follow request from ${req.username}`}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
