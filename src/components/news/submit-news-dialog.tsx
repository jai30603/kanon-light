"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { submitUserNewsAction } from "@/features/news/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { Send, Loader2, Info } from "lucide-react";

export interface SubmitNewsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserId?: string | null;
  onSubmitted?: () => void;
}

export function SubmitNewsDialog({
  open,
  onOpenChange,
  onSubmitted,
}: SubmitNewsDialogProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [headline, setHeadline] = React.useState("");
  const [excerpt, setExcerpt] = React.useState("");
  const [sourceUrl, setSourceUrl] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const resetForm = () => {
    setHeadline("");
    setExcerpt("");
    setSourceUrl("");
    setIsSubmitting(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetForm();
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    requireAuth(async () => {
      const trimmedHeadline = headline.trim();
      const trimmedExcerpt = excerpt.trim();
      const trimmedUrl = sourceUrl.trim();

      if (!trimmedHeadline) {
        toast({
          title: "Headline Required",
          description: "Please provide a headline for the news item.",
          type: "danger",
        });
        return;
      }

      if (!trimmedUrl) {
        toast({
          title: "Source Link Required",
          description:
            "Please provide the canonical link to the original article.",
          type: "danger",
        });
        return;
      }

      setIsSubmitting(true);
      try {
        const res = await submitUserNewsAction({
          headline: trimmedHeadline,
          excerpt: trimmedExcerpt || undefined,
          sourceUrl: trimmedUrl,
        });

        if (res.success) {
          toast({
            title: "Submitted, awaiting review",
            description:
              "Your news submission has been queued for moderation. It will appear publicly once approved.",
            type: "success",
          });
          resetForm();
          onOpenChange(false);
          onSubmitted?.();
        } else {
          toast({
            title: "Submission Failed",
            description: res.error || "Unable to submit news item.",
            type: "danger",
          });
        }
      } catch {
        toast({
          title: "Error",
          description: "An unexpected network error occurred.",
          type: "danger",
        });
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="glass overflow-hidden rounded-[var(--radius-card)] p-0 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xl sm:max-w-md">
        {/* Header */}
        <DialogHeader className="border-border/60 border-b p-5 pb-4">
          <div className="flex items-center gap-2">
            <span className="border-accent-fg/40 bg-accent-soft text-accent-fg rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase">
              Community Dispatch
            </span>
          </div>
          <DialogTitle className="text-text font-heading text-lg font-bold tracking-tight">
            Submit News
          </DialogTitle>
          <DialogDescription className="text-muted text-xs leading-relaxed">
            Share breaking anime, manga, or manhwa news. Submissions are
            reviewed by staff before going live.
          </DialogDescription>
        </DialogHeader>

        {/* Content Notice */}
        <div className="border-border/40 bg-surface-2/60 mx-5 mt-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs">
          <Info className="text-accent-fg mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-text-secondary leading-normal">
            <strong>Source-linking policy:</strong> Provide a headline, short
            summary, and the canonical source link. Full article text is never
            stored or reproduced.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-5 pt-3">
          {/* Headline */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="news-headline"
                className="text-text font-semibold"
              >
                Headline <span className="text-danger">*</span>
              </label>
              <span className="text-muted font-mono text-[10px]">
                {headline.length}/200
              </span>
            </div>
            <Input
              id="news-headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value.slice(0, 200))}
              placeholder="e.g. Chainsaw Man Reze Arc Movie Announced for Summer 2026"
              className="border-border bg-surface-2 text-text placeholder:text-muted rounded-xl text-xs"
              required
              disabled={isSubmitting}
            />
          </div>

          {/* Excerpt */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="news-excerpt" className="text-text font-semibold">
                Short Excerpt / Summary
              </label>
              <span className="text-muted font-mono text-[10px]">
                {excerpt.length}/500
              </span>
            </div>
            <Textarea
              id="news-excerpt"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value.slice(0, 500))}
              placeholder="Brief overview of the announcement (1-3 sentences). Do not paste full article text."
              rows={3}
              className="border-border bg-surface-2 text-text placeholder:text-muted resize-none rounded-xl text-xs"
              disabled={isSubmitting}
            />
          </div>

          {/* Source URL */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="news-url" className="text-text font-semibold">
                Original Article URL <span className="text-danger">*</span>
              </label>
            </div>
            <Input
              id="news-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://example.com/article"
              className="border-border bg-surface-2 text-text placeholder:text-muted rounded-xl text-xs"
              required
              disabled={isSubmitting}
            />
          </div>

          {/* Actions */}
          <div className="border-border/40 flex items-center justify-end gap-2.5 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting}
              className="rounded-full text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || !headline.trim() || !sourceUrl.trim()}
              className="bg-primary text-primary-foreground rounded-full text-xs font-bold hover:opacity-90"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  Submit Dispatch
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
