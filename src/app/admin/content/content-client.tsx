"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  adminDeleteReview,
  adminDeletePost,
  adminDeleteCollection,
  adminDeleteMessage,
  adminDeleteComment,
  adminToggleReviewCommentsLock,
  adminToggleCollectionCommentsLock,
} from "@/features/admin/content";
import { Trash2, Loader2, ShieldCheck, Lock, Unlock } from "lucide-react";
import { Card } from "@/components/ui/card";

export function ContentModerationClient() {
  const { toast } = useToast();
  const [contentType, setContentType] = React.useState<
    "review" | "post" | "collection" | "message" | "comment"
  >("review");
  const [targetId, setTargetId] = React.useState("");
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Thread lock states
  const [lockTargetType, setLockTargetType] = React.useState<
    "review" | "collection"
  >("review");
  const [lockTargetId, setLockTargetId] = React.useState("");
  const [isLocking, setIsLocking] = React.useState(false);

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = targetId.trim();
    if (!id) {
      toast({ title: "Please enter a valid target ID", type: "danger" });
      return;
    }

    if (
      !confirm(
        `Are you sure you want to permanently delete this ${contentType} (${id})? This action cannot be undone.`
      )
    ) {
      return;
    }

    setIsDeleting(true);
    try {
      let res: { success: boolean; error?: string } = { success: false };
      if (contentType === "review") {
        res = await adminDeleteReview(id);
      } else if (contentType === "post") {
        res = await adminDeletePost(id);
      } else if (contentType === "collection") {
        res = await adminDeleteCollection(id);
      } else if (contentType === "message") {
        res = await adminDeleteMessage(id);
      } else if (contentType === "comment") {
        res = await adminDeleteComment(id);
      }

      if (res.success) {
        toast({
          title: `Successfully deleted ${contentType}`,
          description: `Target ID ${id} was purged from the database.`,
          type: "success",
        });
        setTargetId("");
      } else {
        toast({
          title: `Failed to delete ${contentType}`,
          description: res.error || "Item not found or delete error.",
          type: "danger",
        });
      }
    } catch {
      toast({ title: "Unexpected deletion error", type: "danger" });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleLock = async (locked: boolean) => {
    const id = lockTargetId.trim();
    if (!id) {
      toast({ title: "Please enter a valid target ID", type: "danger" });
      return;
    }

    setIsLocking(true);
    try {
      let res: { success: boolean; error?: string } = { success: false };
      if (lockTargetType === "review") {
        res = await adminToggleReviewCommentsLock(id, locked);
      } else {
        res = await adminToggleCollectionCommentsLock(id, locked);
      }

      if (res.success) {
        toast({
          title: `Comments ${locked ? "locked" : "unlocked"} successfully`,
          description: `Admin lock applied to ${lockTargetType} (${id}).`,
          type: "success",
        });
        setLockTargetId("");
      } else {
        toast({
          title: `Failed to update lock`,
          description: res.error || "Operation failed.",
          type: "danger",
        });
      }
    } catch {
      toast({ title: "Unexpected error", type: "danger" });
    } finally {
      setIsLocking(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* 1. Direct Content Purge */}
      <Card className="border-border bg-surface-2 space-y-5 rounded-[var(--radius-card)] border p-6">
        <div>
          <h2 className="font-heading text-text flex items-center gap-2 text-base font-bold">
            <Trash2 className="text-danger h-4 w-4" />
            Direct Content Removal
          </h2>
          <p className="text-muted mt-1 text-xs">
            Permanently remove any problematic review, timeline post,
            collection, direct message, or comment by UUID.
          </p>
        </div>

        <form onSubmit={handleDelete} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-text-secondary text-xs font-medium">
              Content Type
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {(
                ["review", "post", "collection", "message", "comment"] as const
              ).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setContentType(type)}
                  className={`cursor-pointer rounded-full border px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                    contentType === type
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface text-muted hover:text-text"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="target-id"
              className="text-text-secondary text-xs font-medium"
            >
              Target UUID
            </label>
            <Input
              id="target-id"
              type="text"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              placeholder="e.g. 123e4567-e89b-12d3-a456-426614174000"
              required
              className="border-border bg-surface text-text rounded-xl font-mono text-xs"
            />
            <p className="text-muted text-[11px]">
              Tip: Copy the target ID directly from the{" "}
              <a href="/admin/reports" className="text-accent-fg underline">
                Reports Queue
              </a>
              .
            </p>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isDeleting || !targetId.trim()}
            className="bg-danger hover:bg-danger/90 w-full rounded-full text-xs font-semibold text-white"
          >
            {isDeleting ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Purging {contentType}...
              </>
            ) : (
              `Purge ${contentType.toUpperCase()}`
            )}
          </Button>
        </form>
      </Card>

      {/* 2. Target Comment Thread Lock */}
      <Card className="border-border bg-surface-2 space-y-5 rounded-[var(--radius-card)] border p-6">
        <div>
          <h2 className="font-heading text-text flex items-center gap-2 text-base font-bold">
            <Lock className="text-amber h-4 w-4" />
            Thread Comment Locking
          </h2>
          <p className="text-muted mt-1 text-xs">
            Administratively lock or unlock comment threads on any review or
            collection by UUID. Prevents all new comments while keeping existing
            comments readable.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-text-secondary text-xs font-medium">
              Target Entity
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["review", "collection"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setLockTargetType(type)}
                  className={`cursor-pointer rounded-full border px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                    lockTargetType === type
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface text-muted hover:text-text"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="lock-target-id"
              className="text-text-secondary text-xs font-medium"
            >
              Entity UUID
            </label>
            <Input
              id="lock-target-id"
              type="text"
              value={lockTargetId}
              onChange={(e) => setLockTargetId(e.target.value)}
              placeholder="e.g. 123e4567-e89b-12d3-a456-426614174000"
              required
              className="border-border bg-surface text-text rounded-xl font-mono text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLocking || !lockTargetId.trim()}
              onClick={() => handleToggleLock(true)}
              className="border-amber/40 text-amber hover:bg-amber/10 w-full rounded-full text-xs font-semibold"
            >
              {isLocking ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Lock className="mr-1.5 h-3.5 w-3.5" />
              )}
              Lock Thread
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLocking || !lockTargetId.trim()}
              onClick={() => handleToggleLock(false)}
              className="border-border hover:bg-surface w-full rounded-full text-xs font-semibold"
            >
              {isLocking ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Unlock className="mr-1.5 h-3.5 w-3.5" />
              )}
              Unlock Thread
            </Button>
          </div>
        </div>
      </Card>

      {/* 3. Architecture Overview */}
      <Card className="border-border bg-surface-2 space-y-4 rounded-[var(--radius-card)] border p-6 lg:col-span-2">
        <h3 className="font-heading text-text flex items-center gap-2 text-sm font-bold">
          <ShieldCheck className="text-accent-fg h-4 w-4" />
          Admin Moderation & Locking Architecture
        </h3>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div className="border-border bg-surface space-y-1 rounded-xl border p-3">
            <strong className="text-text block">Comment Purge</strong>
            <span className="text-muted">
              Removes leaf comments or replies permanently. Top-level comments
              with existing replies soft-delete to preserve reply thread
              integrity.
            </span>
          </div>

          <div className="border-border bg-surface space-y-1 rounded-xl border p-3">
            <strong className="text-text block">Admin Thread Lock</strong>
            <span className="text-muted">
              Sets{" "}
              <code className="font-mono text-[11px]">
                comments_admin_locked
              </code>
              . The row owner cannot clear this flag; only admins can unlock it.
            </span>
          </div>

          <div className="border-border bg-surface space-y-1 rounded-xl border p-3">
            <strong className="text-text block">Review & Post Purge</strong>
            <span className="text-muted">
              Purges review or post text while maintaining foreign key integrity
              and triggers for metrics.
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
