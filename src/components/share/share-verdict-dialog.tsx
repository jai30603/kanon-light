"use client";

import * as React from "react";
import { Title, SessionUser } from "@/lib/types";
import { VerdictDistribution } from "@/components/ui/verdict-meter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { StoryExportCard, PostExportCard } from "./verdict-export-templates";
import { shareVerdictToFeedAction } from "@/features/feed/actions";
import {
  Download,
  Share2,
  Rss,
  Smartphone,
  LayoutTemplate,
  Copy,
  Check,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { toPng, toBlob } from "html-to-image";

export interface ShareVerdictDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: Title;
  distribution: VerdictDistribution;
  currentUser?: SessionUser | null;
  userVerdict?: number | null;
}

export function ShareVerdictDialog({
  open,
  onOpenChange,
  title,
  distribution,
  currentUser,
  userVerdict,
}: ShareVerdictDialogProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = React.useState<"menu" | "story" | "post">(
    "menu"
  );
  const [isExporting, setIsExporting] = React.useState(false);
  const [isSharingToFeed, setIsSharingToFeed] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);

  const storyRef = React.useRef<HTMLDivElement>(null);
  const postRef = React.useRef<HTMLDivElement>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setActiveTab("menu");
    }
    onOpenChange(nextOpen);
  };

  // Handler: Save PNG Download
  const handleDownloadImage = async (type: "story" | "post") => {
    const node = type === "story" ? storyRef.current : postRef.current;
    if (!node) return;

    setIsExporting(true);
    try {
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
      });

      const link = document.createElement("a");
      link.download = `kanon-${title.slug}-verdict-${type}.png`;
      link.href = dataUrl;
      link.click();

      toast({
        title: "Image Saved",
        description: `Downloaded ${type === "story" ? "Story (9:16)" : "Post (3:4)"} image.`,
        type: "success",
      });
    } catch (err) {
      console.error("Export error:", err);
      toast({
        title: "Export Failed",
        description: "Could not generate image. Please try again.",
        type: "danger",
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Handler: Share to Feed
  const handleShareToFeed = async () => {
    if (!currentUser) {
      toast({
        title: "Login Required",
        description: "Please sign in to share verdicts to the community feed.",
        type: "danger",
      });
      return;
    }

    if (!userVerdict) {
      toast({
        title: "Rating Required",
        description:
          "You must rate this title first before sharing your verdict to the feed.",
        type: "danger",
      });
      return;
    }

    setIsSharingToFeed(true);
    try {
      const res = await shareVerdictToFeedAction({ titleId: title.id });
      if (!res.success) {
        toast({
          title: "Could not share to feed",
          description: res.error || "Please try again later.",
          type: "danger",
        });
      } else {
        toast({
          title: "Verdict Shared to Feed",
          description:
            "Your verdict has been posted to the global community feed!",
          type: "success",
        });
        onOpenChange(false);
      }
    } catch (err) {
      console.error("Share to feed error:", err);
      toast({
        title: "Error",
        description: "An unexpected error occurred while sharing.",
        type: "danger",
      });
    } finally {
      setIsSharingToFeed(false);
    }
  };

  // Handler: Native Device Share Sheet with fallback
  const handleNativeShare = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    const shareTitle = `${title.title} — Community Verdict on Kanon`;
    const shareText = `Check out the community consensus for ${title.title} on Kanon!`;

    // Attempt file-based native share if supported
    if (
      typeof navigator !== "undefined" &&
      navigator.share &&
      storyRef.current
    ) {
      try {
        const blob = await toBlob(storyRef.current, {
          pixelRatio: 2,
          cacheBust: true,
        });

        if (blob) {
          const file = new File([blob], `kanon-${title.slug}-verdict.png`, {
            type: "image/png",
          });

          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: shareTitle,
              text: shareText,
              url: shareUrl,
              files: [file],
            });
            onOpenChange(false);
            return;
          }
        }

        // Fallback to text/URL share if file sharing is not supported
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        onOpenChange(false);
        return;
      } catch (err) {
        // Ignore user cancellation
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    // Fallback: Copy link to clipboard
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
      toast({
        title: "Link Copied",
        description: "Title link copied to clipboard.",
        type: "success",
      });
    } catch {
      toast({
        title: "Share Failed",
        description: "Could not share link. Please copy URL manually.",
        type: "danger",
      });
    }
  };

  return (
    <>
      {/* Off-screen fixed container for html-to-image capture */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-9999px",
          top: "-9999px",
          opacity: 0,
          pointerEvents: "none",
        }}
      >
        <StoryExportCard
          ref={storyRef}
          title={title}
          distribution={distribution}
        />
        <PostExportCard
          ref={postRef}
          title={title}
          distribution={distribution}
        />
      </div>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {activeTab === "menu"
                ? "Share Title & Verdict"
                : activeTab === "story"
                  ? "Export Story (9:16)"
                  : "Export Post (3:4)"}
            </DialogTitle>
          </DialogHeader>

          {/* Main Share Menu */}
          {activeTab === "menu" && (
            <div className="space-y-4 pt-2">
              <p className="text-text-secondary text-xs">
                Share this title&apos;s community consensus, export high-res
                artwork, or post directly to the Kanon feed.
              </p>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {/* 1. Export Story */}
                <button
                  type="button"
                  onClick={() => setActiveTab("story")}
                  className="bg-surface-2 hover:bg-surface-2/80 border-border hover:border-brand-orange/40 group flex flex-col items-start rounded-[var(--radius-button)] border p-4 text-left transition-all"
                >
                  <div className="bg-brand-orange/15 text-brand-orange mb-2 flex h-9 w-9 items-center justify-center rounded-[var(--radius-button)]">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <span className="text-text group-hover:text-brand-orange font-heading text-sm font-bold transition-colors">
                    Export Story
                  </span>
                  <span className="text-muted mt-0.5 text-xs">
                    1080x1920 (9:16) for social stories
                  </span>
                </button>

                {/* 2. Export Post */}
                <button
                  type="button"
                  onClick={() => setActiveTab("post")}
                  className="bg-surface-2 hover:bg-surface-2/80 border-border hover:border-brand-orange/40 group flex flex-col items-start rounded-[var(--radius-button)] border p-4 text-left transition-all"
                >
                  <div className="bg-brand-orange/15 text-brand-orange mb-2 flex h-9 w-9 items-center justify-center rounded-[var(--radius-button)]">
                    <LayoutTemplate className="h-5 w-5" />
                  </div>
                  <span className="text-text group-hover:text-brand-orange font-heading text-sm font-bold transition-colors">
                    Export Post
                  </span>
                  <span className="text-muted mt-0.5 text-xs">
                    1080x1350 (3:4) for social feeds
                  </span>
                </button>
              </div>

              <div className="border-border/60 space-y-2 border-t pt-3">
                {/* 3. Post to Kanon Feed */}
                <button
                  type="button"
                  onClick={handleShareToFeed}
                  disabled={isSharingToFeed}
                  className="bg-surface-2 hover:bg-surface-2/80 border-border hover:border-primary/40 group flex w-full items-center justify-between rounded-[var(--radius-button)] border p-3.5 text-left transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="bg-primary/15 text-primary flex h-8 w-8 items-center justify-center rounded-[var(--radius-button)]">
                      <Rss className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="text-text group-hover:text-primary font-heading block text-xs font-bold transition-colors">
                        Post to Kanon Feed
                      </span>
                      <span className="text-muted block text-[11px]">
                        Share consensus to the global timeline
                      </span>
                    </div>
                  </div>
                  {isSharingToFeed ? (
                    <Loader2 className="text-muted h-4 w-4 animate-spin" />
                  ) : (
                    <ExternalLink className="text-muted group-hover:text-primary h-4 w-4 transition-colors" />
                  )}
                </button>

                {/* 4. Native Device Share */}
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="bg-surface-2 hover:bg-surface-2/80 border-border hover:border-text/40 group flex w-full items-center justify-between rounded-[var(--radius-button)] border p-3.5 text-left transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="bg-surface text-text-secondary border-border flex h-8 w-8 items-center justify-center rounded-[var(--radius-button)] border">
                      <Share2 className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="text-text font-heading block text-xs font-bold">
                        Device Share / Copy Link
                      </span>
                      <span className="text-muted block text-[11px]">
                        Trigger native share sheet or copy URL
                      </span>
                    </div>
                  </div>
                  {copiedLink ? (
                    <Check className="text-success h-4 w-4" />
                  ) : (
                    <Copy className="text-muted group-hover:text-text h-4 w-4 transition-colors" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Story Preview & Download */}
          {activeTab === "story" && (
            <div className="space-y-4 pt-2">
              <div className="border-border relative mx-auto flex h-[360px] w-[202px] flex-col items-center justify-center overflow-hidden rounded-[14px] border bg-[#08090D] shadow-xl">
                <div className="pointer-events-none absolute origin-center scale-[0.1875] transform-gpu select-none">
                  <StoryExportCard title={title} distribution={distribution} />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setActiveTab("menu")}
                  className="text-xs"
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="default"
                  disabled={isExporting}
                  onClick={() => handleDownloadImage("story")}
                  className="gap-1.5"
                >
                  {isExporting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      <span>Save Image (1080x1920)</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Post Preview & Download */}
          {activeTab === "post" && (
            <div className="space-y-4 pt-2">
              <div className="border-border relative mx-auto flex h-[337px] w-[270px] flex-col items-center justify-center overflow-hidden rounded-[14px] border bg-[#08090D] shadow-xl">
                <div className="pointer-events-none absolute origin-center scale-[0.25] transform-gpu select-none">
                  <PostExportCard title={title} distribution={distribution} />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setActiveTab("menu")}
                  className="text-xs"
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="default"
                  disabled={isExporting}
                  onClick={() => handleDownloadImage("post")}
                  className="gap-1.5"
                >
                  {isExporting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      <span>Save Image (1080x1350)</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
