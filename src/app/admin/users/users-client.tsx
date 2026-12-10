"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  listUsersAction,
  suspendUserAction,
  unsuspendUserAction,
  type AdminUserRow,
} from "@/features/admin/users";
import { adminSetTrustedCriticAction } from "@/features/platform/extras-actions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Search,
  Shield,
  UserX,
  UserCheck,
  ExternalLink,
  Loader2,
  Lock,
  Globe,
  History,
  BadgeCheck,
} from "lucide-react";

export interface UsersClientProps {
  initialUsers: AdminUserRow[];
  initialTotal: number;
  currentAdminId: string;
  /** All trusted critic ids, or null when the switch is off. */
  trustedCriticIds?: string[] | null;
}

export function UsersClient({
  initialUsers,
  initialTotal,
  currentAdminId,
  trustedCriticIds = null,
}: UsersClientProps) {
  const { toast } = useToast();
  const [trusted, setTrusted] = React.useState<Set<string>>(
    () => new Set(trustedCriticIds ?? [])
  );

  const handleToggleTrusted = async (u: AdminUserRow) => {
    const next = !trusted.has(u.id);
    const res = await adminSetTrustedCriticAction({
      userId: u.id,
      trusted: next,
    });
    if (!res.success) {
      toast({ title: res.error || "Couldn't update", type: "danger" });
      return;
    }
    setTrusted((prev) => {
      const copy = new Set(prev);
      if (next) copy.add(u.id);
      else copy.delete(u.id);
      return copy;
    });
    toast({
      title: next
        ? "Trusted critic label added"
        : "Trusted critic label removed",
      type: "success",
    });
  };
  const [users, setUsers] = React.useState<AdminUserRow[]>(initialUsers);
  const [total, setTotal] = React.useState(initialTotal);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "active" | "suspended"
  >("all");
  const [isLoading, setIsLoading] = React.useState(false);

  // Suspend Dialog
  const [suspendTarget, setSuspendTarget] = React.useState<AdminUserRow | null>(
    null
  );
  const [suspendReason, setSuspendReason] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [historyTarget, setHistoryTarget] = React.useState<AdminUserRow | null>(
    null
  );

  const fetchUsers = React.useCallback(
    async (query: string, status: "all" | "active" | "suspended") => {
      setIsLoading(true);
      try {
        const res = await listUsersAction({
          query: query.trim() || undefined,
          status,
          limit: 50,
        });
        if (res.success && res.data) {
          setUsers(res.data.users);
          setTotal(res.data.total);
        } else {
          toast({ title: res.error || "Failed to load users", type: "danger" });
        }
      } catch {
        toast({ title: "Failed to load users", type: "danger" });
      } finally {
        setIsLoading(false);
      }
    },
    [toast]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchUsers(search, statusFilter);
  };

  const handleStatusFilterChange = (status: "all" | "active" | "suspended") => {
    setStatusFilter(status);
    fetchUsers(search, status);
  };

  const handleConfirmSuspend = async () => {
    if (!suspendTarget) return;
    const trimmedReason = suspendReason.trim();
    if (trimmedReason.length < 5 || trimmedReason.length > 500) {
      toast({
        title: "Invalid Reason",
        description: "Reason must be between 5 and 500 characters.",
        type: "danger",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await suspendUserAction({
        userId: suspendTarget.id,
        reason: trimmedReason,
      });

      if (res.success) {
        toast({
          title: `Suspended @${suspendTarget.username}`,
          type: "success",
        });
        setUsers((prev) =>
          prev.map((u) =>
            u.id === suspendTarget.id
              ? {
                  ...u,
                  isSuspended: true,
                  activeSuspensionReason: trimmedReason,
                  activeSuspensionAt: new Date(),
                  suspensionHistory: [
                    {
                      id: "new",
                      reason: trimmedReason,
                      suspendedAt: new Date(),
                      suspendedBy: currentAdminId,
                      liftedAt: null,
                      liftedBy: null,
                    },
                    ...(u.suspensionHistory || []),
                  ],
                }
              : u
          )
        );
        setSuspendTarget(null);
        setSuspendReason("");
      } else {
        toast({
          title: "Failed to suspend user",
          description: res.error,
          type: "danger",
        });
      }
    } catch {
      toast({ title: "An unexpected error occurred", type: "danger" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnsuspend = async (targetUser: AdminUserRow) => {
    setIsLoading(true);
    try {
      const res = await unsuspendUserAction({ userId: targetUser.id });
      if (res.success) {
        toast({
          title: `Unsuspended @${targetUser.username}`,
          type: "success",
        });
        setUsers((prev) =>
          prev.map((u) =>
            u.id === targetUser.id ? { ...u, isSuspended: false } : u
          )
        );
      } else {
        toast({
          title: "Failed to unsuspend user",
          description: res.error,
          type: "danger",
        });
      }
    } catch {
      toast({ title: "An unexpected error occurred", type: "danger" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls: Search and Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          className="flex max-w-md flex-1 items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="text-muted absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2" />
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by username or display name..."
              className="border-border bg-surface text-text rounded-full pl-9 text-xs"
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            className="rounded-full text-xs"
          >
            Search
          </Button>
        </form>

        <div className="border-border bg-surface flex items-center gap-1 rounded-full border p-1">
          {(["all", "active", "suspended"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleStatusFilterChange(s)}
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                statusFilter === s
                  ? "bg-primary text-primary-foreground"
                  : "text-muted hover:text-text"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="text-muted font-mono text-xs">
        Showing {users.length} of {total} users
      </div>

      {/* Table */}
      <div className="glass overflow-x-auto rounded-[var(--radius-card)] border shadow-[inset_0_1px_0_var(--glass-highlight)]">
        <table className="w-full text-left text-xs">
          <thead className="border-border bg-surface-2/60 text-muted border-b font-mono text-[11px] uppercase">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Privacy</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-border/40 divide-y">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="text-muted py-12 text-center">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  <span className="mt-2 block">Loading users...</span>
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-muted py-8 text-center">
                  No users found matching query.
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const isSelf = u.id === currentAdminId;
                const isTargetAdmin = u.role === "admin";

                return (
                  <tr
                    key={u.id}
                    className="hover:bg-surface-2/40 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          username={u.username}
                          avatarColor={u.avatarColor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-text truncate font-semibold">
                            {u.displayName || u.username}
                          </div>
                          <div className="text-muted font-mono text-[11px]">
                            @{u.username}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {u.role === "admin" ? (
                        <span className="border-accent-fg/40 bg-accent-soft text-accent-fg inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                          <Shield className="h-3 w-3" />
                          Admin
                        </span>
                      ) : (
                        <span className="border-border text-muted inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px]">
                          User
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {u.isPrivate ? (
                        <span className="text-muted inline-flex items-center gap-1 text-[11px]">
                          <Lock className="h-3 w-3" />
                          Private
                        </span>
                      ) : (
                        <span className="text-muted inline-flex items-center gap-1 text-[11px]">
                          <Globe className="h-3 w-3" />
                          Public
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {u.isSuspended ? (
                        <div className="space-y-1">
                          <span className="border-danger/40 bg-danger/10 text-danger inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold">
                            Suspended
                          </span>
                          {u.activeSuspensionReason && (
                            <p
                              className="text-muted line-clamp-1 max-w-[200px] text-[10px]"
                              title={u.activeSuspensionReason}
                            >
                              {u.activeSuspensionReason}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="border-success/40 bg-success/10 text-success inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold">
                          Active
                        </span>
                      )}
                    </td>

                    <td className="text-muted px-4 py-3 font-mono text-[11px]">
                      {new Date(u.createdAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {u.suspensionHistory &&
                          u.suspensionHistory.length > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setHistoryTarget(u)}
                              title="View suspension history"
                              className="hover:bg-surface-2 text-muted hover:text-text h-7 w-7 rounded-full p-1.5 transition-colors"
                            >
                              <History className="h-3.5 w-3.5" />
                            </Button>
                          )}

                        {trustedCriticIds !== null && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleTrusted(u)}
                            aria-pressed={trusted.has(u.id)}
                            title="Trusted critic label"
                            className={
                              trusted.has(u.id)
                                ? "bg-violet/10 text-violet-fg rounded-full px-3 py-1 text-xs"
                                : "hover:bg-surface-2 text-muted hover:text-text rounded-full px-3 py-1 text-xs"
                            }
                          >
                            <BadgeCheck className="mr-1 h-3.5 w-3.5" />
                            {trusted.has(u.id) ? "Trusted" : "Make trusted"}
                          </Button>
                        )}

                        <Link
                          href={`/u/${u.username}`}
                          target="_blank"
                          title="View public profile"
                          className="hover:bg-surface-2 text-muted hover:text-text rounded-full p-1.5 transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>

                        {u.isSuspended ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleUnsuspend(u)}
                            className="border-success/40 text-success hover:bg-success/10 rounded-full px-3 py-1 text-xs"
                          >
                            <UserCheck className="mr-1 h-3.5 w-3.5" />
                            Unsuspend
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isSelf || isTargetAdmin}
                            onClick={() => setSuspendTarget(u)}
                            className="hover:bg-danger/10 text-muted hover:text-danger rounded-full px-3 py-1 text-xs disabled:opacity-40"
                            title={
                              isSelf
                                ? "Cannot suspend self"
                                : isTargetAdmin
                                  ? "Cannot suspend another admin"
                                  : "Suspend user"
                            }
                          >
                            <UserX className="mr-1 h-3.5 w-3.5" />
                            Suspend
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Suspend Confirmation Dialog */}
      <Dialog
        open={Boolean(suspendTarget)}
        onOpenChange={(open) => !open && setSuspendTarget(null)}
      >
        <DialogContent className="glass max-w-md rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xl">
          <DialogHeader className="space-y-2">
            <DialogTitle className="font-heading text-text text-base font-bold">
              Suspend Account: @{suspendTarget?.username}
            </DialogTitle>
            <DialogDescription className="text-muted text-xs">
              Suspending this account will block the user from publishing posts,
              reviews, ratings, direct messages, follows, and news. They will
              still be able to log in and view content.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="suspend-reason"
                className="text-text-secondary text-xs font-medium"
              >
                Reason (Required, 5-500 characters)
              </label>
              <span className="text-muted font-mono text-[10px]">
                {suspendReason.length}/500
              </span>
            </div>
            <Textarea
              id="suspend-reason"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              minLength={5}
              maxLength={500}
              rows={3}
              placeholder="Explain why this account is being suspended..."
              className="border-border bg-surface-2 text-text placeholder:text-muted rounded-xl text-xs"
            />
          </div>

          <DialogFooter className="mt-4 flex gap-2 sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSuspendTarget(null);
                setSuspendReason("");
              }}
              disabled={isSubmitting}
              className="rounded-full text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleConfirmSuspend}
              disabled={
                isSubmitting ||
                suspendReason.trim().length < 5 ||
                suspendReason.trim().length > 500
              }
              className="bg-danger-fill hover:bg-danger-fill/90 rounded-full text-xs text-white"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Suspending...
                </>
              ) : (
                "Confirm Suspension"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspension History Dialog */}
      <Dialog
        open={Boolean(historyTarget)}
        onOpenChange={(open) => !open && setHistoryTarget(null)}
      >
        <DialogContent className="glass max-w-lg rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="font-heading text-text text-base font-bold">
              Suspension History: @{historyTarget?.username}
            </DialogTitle>
            <DialogDescription className="text-muted text-xs">
              Audit log of all suspensions and lift events for this account.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 max-h-[60vh] space-y-3 overflow-y-auto">
            {!historyTarget?.suspensionHistory ||
            historyTarget.suspensionHistory.length === 0 ? (
              <p className="text-muted py-4 text-center text-xs">
                No past suspension records found.
              </p>
            ) : (
              historyTarget.suspensionHistory.map((s, idx) => (
                <div
                  key={s.id || idx}
                  className="border-border/60 bg-surface-2 space-y-2 rounded-xl border p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={
                        !s.liftedAt
                          ? "border-danger/40 bg-danger/10 text-danger inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                          : "border-success/40 bg-success/10 text-success inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                      }
                    >
                      {!s.liftedAt ? "Active Suspension" : "Lifted"}
                    </span>
                    <span className="text-muted font-mono text-[10px]">
                      {new Date(s.suspendedAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <p className="text-text leading-relaxed whitespace-pre-wrap">
                    {s.reason}
                  </p>

                  <div className="border-border/40 text-muted flex items-center justify-between border-t pt-2 text-[10px]">
                    <span>
                      Suspended by:{" "}
                      <span className="text-text font-mono">
                        {s.suspendedBy
                          ? `Admin (${s.suspendedBy.slice(0, 8)})`
                          : "Deleted admin"}
                      </span>
                    </span>
                    {s.liftedAt && (
                      <span>
                        Lifted on{" "}
                        {new Date(s.liftedAt).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <DialogFooter className="mt-4 flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setHistoryTarget(null)}
              className="rounded-full text-xs"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
