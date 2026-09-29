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
import { FollowUserItem } from "@/features/follows/queries";
import { Lock, Users } from "lucide-react";

export interface FollowListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  users: FollowUserItem[];
  emptyMessage: string;
}

export function FollowListDialog({
  open,
  onOpenChange,
  title,
  users,
  emptyMessage,
}: FollowListDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-surface max-w-sm p-5 sm:max-w-md">
        <DialogHeader className="border-border border-b pb-3 text-left">
          <DialogTitle className="font-heading text-text flex items-center gap-2 text-base font-bold">
            <Users className="text-primary h-4 w-4" />
            <span>{title}</span>
            <span className="text-muted font-mono text-xs">
              ({users.length})
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[360px] space-y-2 overflow-y-auto pt-2">
          {users.length === 0 ? (
            <div className="text-muted py-8 text-center text-xs">
              {emptyMessage}
            </div>
          ) : (
            users.map((user) => (
              <Link
                key={user.userId}
                href={`/u/${user.username}`}
                onClick={() => onOpenChange(false)}
                className="hover:bg-surface-2 group border-border/50 flex items-center justify-between rounded-[var(--radius-button)] border p-2.5 transition-colors"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar
                    username={user.username}
                    avatarColor={user.avatarColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-text group-hover:text-primary truncate text-xs font-semibold">
                        {user.displayName || user.username}
                      </span>
                      {user.isPrivate && (
                        <Lock className="text-muted h-3 w-3 shrink-0" />
                      )}
                    </div>
                    <span className="text-muted block truncate font-mono text-[11px]">
                      @{user.username}
                    </span>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
