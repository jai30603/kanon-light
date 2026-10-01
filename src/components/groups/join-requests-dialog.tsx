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
import { GroupMemberItem } from "@/features/groups/queries";
import { respondToJoinRequestAction } from "@/features/groups/actions";
import { UserCheck, Check, X, ShieldAlert, Loader2 } from "lucide-react";

export interface JoinRequestsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupId: string;
  requests: GroupMemberItem[];
  onRequestHandled?: (userId: string, accepted: boolean) => void;
}

export function JoinRequestsDialog({
  open,
  onOpenChange,
  groupId,
  requests: initialRequests,
  onRequestHandled,
}: JoinRequestsDialogProps) {
  const [requests, setRequests] = React.useState(initialRequests);
  const [processingId, setProcessingId] = React.useState<string | null>(null);

  const handleRespond = async (userId: string, accept: boolean) => {
    setProcessingId(userId);
    try {
      const res = await respondToJoinRequestAction({ groupId, userId, accept });
      if (res.success) {
        setRequests((prev) => prev.filter((r) => r.userId !== userId));
        onRequestHandled?.(userId, accept);
      }
    } catch (err) {
      console.error("Error responding to join request:", err);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-surface max-w-sm p-5 sm:max-w-md">
        <DialogHeader className="border-border border-b pb-3 text-left">
          <DialogTitle className="font-heading text-text flex items-center gap-2 text-base font-bold">
            <UserCheck className="text-amber h-4 w-4" />
            <span>Group Join Requests</span>
            <span className="text-muted font-mono text-xs">
              ({requests.length})
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[360px] space-y-2.5 overflow-y-auto pt-2">
          {requests.length === 0 ? (
            <div className="text-muted py-8 text-center text-xs">
              <ShieldAlert className="text-muted/60 mx-auto mb-2 h-6 w-6" />
              No pending join requests at this time.
            </div>
          ) : (
            requests.map((req) => {
              const isBusy = processingId === req.userId;
              return (
                <div
                  key={req.id}
                  className="border-border/60 bg-surface-2/40 flex items-center justify-between gap-3 rounded-[var(--radius-button)] border p-2.5"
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
                      <span className="text-text hover:text-primary block truncate text-xs font-semibold">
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
                          onClick={() => handleRespond(req.userId, true)}
                          className="h-7 px-2.5 text-xs"
                          aria-label={`Accept join request from ${req.username}`}
                        >
                          <Check className="mr-1 h-3 w-3" />
                          <span>Accept</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleRespond(req.userId, false)}
                          className="hover:border-danger/40 hover:text-danger h-7 px-2 text-xs"
                          aria-label={`Deny join request from ${req.username}`}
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
