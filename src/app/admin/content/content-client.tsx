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
} from "@/features/admin/content";
import { Trash2, Loader2, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";

export function ContentModerationClient() {
  const { toast } = useToast();
  const [contentType, setContentType] = React.useState<
    "review" | "post" | "collection" | "message"
  >("review");
  const [targetId, setTargetId] = React.useState("");
  const [isDeleting, setIsDeleting] = React.useState(false);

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

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="border-border bg-surface-2 space-y-5 rounded-[var(--radius-card)] border p-6">
        <div>
          <h2 className="font-heading text-text flex items-center gap-2 text-base font-bold">
            <Trash2 className="text-danger h-4 w-4" />
            Direct Content Removal
          </h2>
          <p className="text-muted mt-1 text-xs">
            Permanently remove any problematic review, timeline post,
            collection, or direct message by UUID.
          </p>
        </div>

        <form onSubmit={handleDelete} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-text-secondary text-xs font-medium">
              Content Type
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(["review", "post", "collection", "message"] as const).map(
                (type) => (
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
                )
              )}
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

      <Card className="border-border bg-surface-2 space-y-5 rounded-[var(--radius-card)] border p-6">
        <div>
          <h2 className="font-heading text-text flex items-center gap-2 text-base font-bold">
            <ShieldCheck className="text-accent-fg h-4 w-4" />
            Admin Deletion Architecture
          </h2>
          <p className="text-muted mt-1 text-xs">
            How admin overrides interact with existing data structures.
          </p>
        </div>

        <div className="text-text-secondary space-y-3 text-xs">
          <div className="border-border bg-surface space-y-1 rounded-xl border p-3.5">
            <strong className="text-text block">Review Deletion</strong>
            <span>
              Purges the review text and associated feed cards while leaving the
              user&apos;s score/verdict in the rating summary intact.
            </span>
          </div>

          <div className="border-border bg-surface space-y-1 rounded-xl border p-3.5">
            <strong className="text-text block">Post Deletion</strong>
            <span>
              Removes the post row and all likes; timeline cascades remove it
              from user feeds and Kanongram immediately.
            </span>
          </div>

          <div className="border-border bg-surface space-y-1 rounded-xl border p-3.5">
            <strong className="text-text block">Collection Deletion</strong>
            <span>
              Deletes the collection and all internal title mappings (
              <code className="font-mono text-[11px]">collection_items</code>).
            </span>
          </div>

          <div className="border-border bg-surface space-y-1 rounded-xl border p-3.5">
            <strong className="text-text block">Message Deletion</strong>
            <span>
              Purges offending direct messages or group chat entries directly
              from the conversation thread.
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
