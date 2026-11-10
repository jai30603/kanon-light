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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { createTextPostAction } from "@/features/feed/actions";
import { FeedPost } from "@/features/feed/queries";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  FileText,
  Award,
  Image as ImageIcon,
  Send,
  Loader2,
  ChevronLeft,
  Sparkles,
} from "lucide-react";
import { motion } from "motion/react";
import { usePrefersReducedMotion } from "@/components/motion";
import { cn } from "@/lib/utils";

export interface CreatePostDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserId?: string | null;
  onPostCreated?: (post: FeedPost) => void;
  initialText?: string;
  initialMode?: "menu" | "text_post";
}

export function CreatePostDialog({
  open,
  onOpenChange,
  currentUserId,
  onPostCreated,
  initialText = "",
  initialMode = "menu",
}: CreatePostDialogProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [mode, setMode] = React.useState<"menu" | "text_post">(initialMode);
  const [textPostBody, setTextPostBody] = React.useState(initialText);
  const [isPosting, setIsPosting] = React.useState(false);
  const [prevOpen, setPrevOpen] = React.useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setTextPostBody(initialText);
      setMode(initialMode);
    }
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setMode(initialMode);
      setTextPostBody(initialText);
      setIsPosting(false);
    }
    onOpenChange(nextOpen);
  };

  const handleSelectType = (type: "text_post" | "badge" | "media") => {
    if (type === "text_post") {
      setMode("text_post");
    }
  };

  const handleBackToMenu = () => {
    setMode("menu");
  };

  const handleSubmitTextPost = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textPostBody.trim();
    if (!trimmed || isPosting) return;

    requireAuth(async () => {
      setIsPosting(true);
      try {
        const res = await createTextPostAction({ body: trimmed });
        if (res.success && res.data) {
          toast({
            title: "Post Published",
            description: "Your update is now live on Kanongram.",
            type: "success",
          });

          if (onPostCreated) {
            const newPost: FeedPost = {
              id: res.data.postId,
              postType: "text_post",
              createdAt: new Date(),
              author: {
                id: currentUserId || "",
                username: "you",
                displayName: "You",
                avatarColor: "text-primary",
                isPrivate: false,
              },
              textPost: {
                id: res.data.postId,
                body: trimmed,
                likeCount: 0,
                viewerHasLiked: false,
              },
            };
            onPostCreated(newPost);
          }

          onOpenChange(false);
        } else {
          toast({
            title: "Failed to publish post",
            description: res.error || "Please try again.",
            type: "danger",
          });
        }
      } catch {
        toast({
          title: "Error",
          description: "An unexpected error occurred. Please try again.",
          type: "danger",
        });
      } finally {
        setIsPosting(false);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md overflow-hidden p-5 sm:p-6">
        <motion.div
          key={mode}
          initial={
            prefersReducedMotion ? false : { opacity: 0, scale: 0.95, y: 8 }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 420, damping: 26, mass: 0.8 }
          }
        >
          {mode === "menu" ? (
            <div className="space-y-4">
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <div className="bg-accent-soft border-accent-fg/30 text-accent-fg flex h-8 w-8 items-center justify-center rounded-full border">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <DialogTitle className="text-base sm:text-lg">
                      Create New Post
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      Choose what you want to share with the community
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-2 pt-2">
                {/* Option 1: Text Post (Active) */}
                <button
                  type="button"
                  onClick={() => handleSelectType("text_post")}
                  className="group border-border bg-surface-2/60 hover:border-accent-fg/50 hover:bg-surface-2 flex w-full cursor-pointer items-center justify-between gap-3.5 rounded-xl border p-3.5 text-left transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="bg-accent-soft text-accent-fg group-hover:bg-primary group-hover:text-primary-foreground flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-heading text-text group-hover:text-accent-fg text-sm font-semibold transition-colors">
                        Text Post
                      </div>
                      <div className="text-muted text-xs">
                        Share thoughts, reactions, or status updates
                      </div>
                    </div>
                  </div>
                </button>

                {/* Option 2: Badge (Disabled / Reserved) */}
                <div className="border-border/40 bg-surface-2/20 text-muted/60 flex w-full cursor-not-allowed items-center justify-between gap-3.5 rounded-xl border p-3.5 opacity-60 select-none">
                  <div className="flex items-center gap-3">
                    <div className="border-border/60 bg-surface-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border">
                      <Award className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-heading text-text/70 text-sm font-semibold">
                        Badge Showcase
                      </div>
                      <div className="text-muted/80 text-xs">
                        Feature earned achievement badges on timeline
                      </div>
                    </div>
                  </div>
                  <span className="border-border/60 bg-surface-2 text-muted rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase">
                    Coming soon
                  </span>
                </div>

                {/* Option 3: Photo/Video (Disabled / Reserved) */}
                <div className="border-border/40 bg-surface-2/20 text-muted/60 flex w-full cursor-not-allowed items-center justify-between gap-3.5 rounded-xl border p-3.5 opacity-60 select-none">
                  <div className="flex items-center gap-3">
                    <div className="border-border/60 bg-surface-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-heading text-text/70 text-sm font-semibold">
                        Photo / Video
                      </div>
                      <div className="text-muted/80 text-xs">
                        Share screenshots, fanart, or video clips
                      </div>
                    </div>
                  </div>
                  <span className="border-border/60 bg-surface-2 text-muted rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase">
                    Coming soon
                  </span>
                </div>
              </div>

              <div className="text-muted border-border/60 border-t pt-3 font-mono text-[11px] leading-relaxed">
                💡 Reviews and Collections are shared directly from title
                details and your collection management screen.
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBackToMenu}
                    className="hover:bg-surface-2 text-muted hover:text-text -ml-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors"
                    aria-label="Back to options"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div>
                    <DialogTitle className="text-base sm:text-lg">
                      New Text Post
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      Post a quick update to Kanongram
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <form onSubmit={handleSubmitTextPost} className="space-y-3 pt-1">
                <Textarea
                  value={textPostBody}
                  onChange={(e) => setTextPostBody(e.target.value)}
                  placeholder="What are you watching, reading, or thinking about? Share your thoughts..."
                  rows={4}
                  maxLength={500}
                  autoFocus
                  className="w-full text-sm"
                />

                <div className="flex items-center justify-between pt-1">
                  <span
                    className={cn(
                      "font-mono text-xs",
                      textPostBody.length >= 480
                        ? "text-danger"
                        : textPostBody.length >= 400
                          ? "text-amber-500"
                          : "text-muted"
                    )}
                  >
                    {textPostBody.length}/500
                  </span>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onOpenChange(false)}
                      disabled={isPosting}
                      className="text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={isPosting || !textPostBody.trim()}
                      className="gap-1.5 font-medium"
                    >
                      {isPosting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>{isPosting ? "Posting..." : "Post"}</span>
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
