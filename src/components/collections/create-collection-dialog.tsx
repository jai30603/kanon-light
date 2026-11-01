"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createCollectionAction } from "@/features/collections/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { FolderPlus, Globe, Lock, Loader2 } from "lucide-react";

export interface CreateCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (collectionId: string) => void;
  defaultTitleId?: string | null;
}

export function CreateCollectionDialog({
  open,
  onOpenChange,
  onSuccess,
  defaultTitleId,
}: CreateCollectionDialogProps) {
  const router = useRouter();
  const { requireAuth } = useRequireAuth();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isPublic, setIsPublic] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter a collection name.");
      return;
    }

    requireAuth(async () => {
      setIsSubmitting(true);
      setError(null);

      try {
        const res = await createCollectionAction({
          name: name.trim(),
          description: description.trim() || undefined,
          isPublic,
          coverTitleId: defaultTitleId || undefined,
        });

        if (!res.success || !res.data) {
          setError(res.error || "Failed to create collection.");
        } else {
          setName("");
          setDescription("");
          setIsPublic(true);
          onOpenChange(false);
          onSuccess?.(res.data.collectionId);
          router.refresh();
        }
      } catch {
        setError("An unexpected error occurred.");
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-surface max-w-md p-5">
        <DialogHeader className="border-border border-b pb-3 text-left">
          <DialogTitle className="font-heading text-text flex items-center gap-2 text-base font-bold">
            <FolderPlus className="text-accent-fg h-4 w-4" />
            <span>Create New Collection</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {error && (
            <div className="border-danger/30 bg-danger/10 text-danger rounded-xl border p-2.5 text-xs">
              {error}
            </div>
          )}

          {/* Collection Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="col-name"
              className="text-text block text-xs font-semibold"
            >
              Collection Name <span className="text-danger">*</span>
            </label>
            <Input
              id="col-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Masterpiece Cyberpunk, Top Shonen 2026..."
              maxLength={60}
              required
              autoFocus
            />
            <span className="text-muted block text-right font-mono text-[10px]">
              {name.length}/60
            </span>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="col-desc"
              className="text-text block text-xs font-semibold"
            >
              Description (Optional)
            </label>
            <Textarea
              id="col-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe this collection's theme or mood..."
              rows={3}
              maxLength={300}
            />
            <span className="text-muted block text-right font-mono text-[10px]">
              {description.length}/300
            </span>
          </div>

          {/* Visibility Toggle */}
          <div className="border-border/60 bg-surface-2/40 flex items-center justify-between rounded-xl border p-3">
            <div className="flex items-center gap-2.5">
              {isPublic ? (
                <Globe className="text-accent-fg h-4 w-4 shrink-0" />
              ) : (
                <Lock className="text-muted h-4 w-4 shrink-0" />
              )}
              <div>
                <div className="text-text text-xs font-semibold">
                  {isPublic ? "Public Collection" : "Private Collection"}
                </div>
                <div className="text-muted text-[11px]">
                  {isPublic
                    ? "Visible on your profile and shareable to Kanongram"
                    : "Visible only to you"}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsPublic(!isPublic)}
              className="text-accent-fg cursor-pointer font-mono text-xs font-semibold hover:underline"
            >
              {isPublic ? "Make Private" : "Make Public"}
            </button>
          </div>

          <DialogFooter className="gap-2 pt-2 sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting || !name.trim()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create Collection</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
