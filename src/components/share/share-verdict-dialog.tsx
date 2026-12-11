"use client";

import * as React from "react";
import type { Title, SessionUser } from "@/lib/types";
import type { VerdictDistribution } from "@/components/ui/verdict-meter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  StoryExportCard,
  PostExportCard,
  buildShareCardModel,
} from "./verdict-export-templates";
import { shareVerdictToFeedAction } from "@/features/feed/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  Download,
  Share2,
  Rss,
  Copy,
  Check,
  Loader2,
  Smartphone,
  LayoutTemplate,
} from "lucide-react";
import { toPng, toBlob } from "html-to-image";
import { logger } from "@/lib/logger";
import { SCORE_LABEL } from "@/lib/verdict-config";
import { cn } from "@/lib/utils";

export interface ShareVerdictDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: Title;
  distribution: VerdictDistribution;
  currentUser?: SessionUser | null;
  userVerdict?: number | null;
}

type CardKind = "story" | "post";

const CARD_INFO: Record<
  CardKind,
  { label: string; size: string; w: number; h: number; scale: number }
> = {
  story: { label: "Story", size: "1080 × 1920", w: 1080, h: 1920, scale: 0.19 },
  post: { label: "Post", size: "1080 × 1350", w: 1080, h: 1350, scale: 0.27 },
};

/** Clean link to the title page, without deep-link query strings. */
export function titleShareUrl(origin: string, slug: string): string {
  return `${origin.replace(/\/+$/, "")}/title/${slug}`;
}

/** The text that goes with a shared link or image. */
export function buildShareText(
  title: Title,
  distribution: VerdictDistribution,
  myVerdict: number | null | undefined
): string {
  const model = buildShareCardModel({ title, distribution, myVerdict });
  const parts: string[] = [];
  if (model.mine)
    parts.push(`My verdict on ${title.title}: ${model.mine.label}.`);
  else parts.push(`${title.title} on Kanon Light.`);
  if (model.score !== null) {
    parts.push(`${SCORE_LABEL} ${model.score.toFixed(1)}/10.`);
  }
  return parts.join(" ");
}

const noopSubscribe = () => () => {};

async function renderCard(node: HTMLElement) {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }
  // The card is already drawn at its full pixel size, so ratio 1 gives
  // exactly the advertised dimensions.
  return {
    pixelRatio: 1,
    cacheBust: true,
    width: node.offsetWidth,
    height: node.offsetHeight,
  };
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
  const { requireAuth, isAuthenticated } = useRequireAuth();
  const [kind, setKind] = React.useState<CardKind>("story");
  const [showMine, setShowMine] = React.useState(true);
  const [busy, setBusy] = React.useState<"save" | "share" | "feed" | null>(
    null
  );
  const [copied, setCopied] = React.useState(false);
  const cardRef = React.useRef<HTMLDivElement>(null);

  const canNativeShare = React.useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator.share === "function",
    () => false
  );

  const myVerdict = showMine ? userVerdict : null;
  const info = CARD_INFO[kind];
  const fileName = `kanon-${title.slug}-${kind}.png`;
  const shareUrl =
    typeof window !== "undefined"
      ? titleShareUrl(window.location.origin, title.slug)
      : "";
  const shareText = buildShareText(title, distribution, myVerdict);
  const signedIn = Boolean(currentUser) || isAuthenticated;

  const handleSave = async () => {
    const node = cardRef.current;
    if (!node) return;
    setBusy("save");
    try {
      const dataUrl = await toPng(node, await renderCard(node));
      const link = document.createElement("a");
      link.download = fileName;
      link.href = dataUrl;
      link.click();
      toast({
        title: "Image saved",
        description: `${info.label} card, ${info.size}.`,
        type: "success",
      });
    } catch (err) {
      logger.error("Share card export failed", err);
      toast({
        title: "Could not make the image",
        description: "Please try again.",
        type: "danger",
      });
    } finally {
      setBusy(null);
    }
  };

  const handleNativeShare = async () => {
    const node = cardRef.current;
    setBusy("share");
    try {
      if (node && navigator.canShare) {
        const blob = await toBlob(node, await renderCard(node));
        if (blob) {
          const file = new File([blob], fileName, { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              text: shareText,
              url: shareUrl,
              files: [file],
            });
            return;
          }
        }
      }
      await navigator.share({
        title: title.title,
        text: shareText,
        url: shareUrl,
      });
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        logger.error("Native share failed", err);
        toast({
          title: "Could not open the share sheet",
          description: "Copy the link instead.",
          type: "danger",
        });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast({
        title: "Could not copy",
        description: shareUrl,
        type: "danger",
      });
    }
  };

  const handleFeed = () => {
    requireAuth(async () => {
      if (!userVerdict) return;
      setBusy("feed");
      try {
        const res = await shareVerdictToFeedAction({ titleId: title.id });
        if (!res.success) {
          toast({
            title: "Could not share to Kanongram",
            description: res.error || "Please try again later.",
            type: "danger",
          });
        } else {
          toast({
            title: "Shared to Kanongram",
            description: "Your verdict is on the timeline.",
            type: "success",
          });
          onOpenChange(false);
        }
      } catch (err) {
        logger.error("Share to Kanongram failed", err);
        toast({
          title: "Something went wrong",
          description: "Please try again.",
          type: "danger",
        });
      } finally {
        setBusy(null);
      }
    });
  };

  const Card = kind === "story" ? StoryExportCard : PostExportCard;
  const feedDisabled = signedIn && !userVerdict;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Share {title.title}</DialogTitle>
        </DialogHeader>

        {open && (
          <div
            aria-hidden="true"
            style={{
              position: "fixed",
              left: "-10000px",
              top: 0,
              pointerEvents: "none",
            }}
          >
            <Card
              ref={cardRef}
              title={title}
              distribution={distribution}
              myVerdict={myVerdict}
            />
          </div>
        )}

        <div className="grid gap-6 pt-2 sm:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center gap-3">
            <div
              className="border-border overflow-hidden rounded-2xl border shadow-[var(--shadow-lg)]"
              style={{
                width: info.w * info.scale,
                height: info.h * info.scale,
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none origin-top-left select-none"
                style={{ transform: `scale(${info.scale})` }}
              >
                <Card
                  title={title}
                  distribution={distribution}
                  myVerdict={myVerdict}
                />
              </div>
            </div>
            <div
              role="radiogroup"
              aria-label="Card size"
              className="bg-surface-2 border-border inline-flex rounded-full border p-1"
            >
              {(["story", "post"] as const).map((k) => {
                const Icon = k === "story" ? Smartphone : LayoutTemplate;
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={kind === k}
                    onClick={() => setKind(k)}
                    className={cn(
                      "focus-visible:ring-ring inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2",
                      kind === k
                        ? "bg-elevated text-text"
                        : "text-muted hover:text-text"
                    )}
                  >
                    <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                    {CARD_INFO[k].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-text-secondary text-sm">
              {info.label} card, {info.size}. Uses a generated cover, so it is
              safe to post anywhere.
            </p>

            {userVerdict ? (
              <label className="border-border bg-surface-2 flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 text-sm">
                <span className="text-text font-medium">
                  Show my verdict on the card
                </span>
                <input
                  type="checkbox"
                  checked={showMine}
                  onChange={(e) => setShowMine(e.target.checked)}
                  className="h-4 w-4 accent-[var(--primary)]"
                />
              </label>
            ) : null}

            <Button
              type="button"
              onClick={handleSave}
              disabled={busy !== null}
              className="min-h-11 gap-2 rounded-full"
            >
              {busy === "save" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Save image
            </Button>

            {canNativeShare && (
              <Button
                type="button"
                variant="outline"
                onClick={handleNativeShare}
                disabled={busy !== null}
                className="min-h-11 gap-2 rounded-full"
              >
                {busy === "share" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                Share image…
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={handleCopy}
              className="min-h-11 gap-2 rounded-full"
            >
              {copied ? (
                <Check className="text-accent-fg h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copied ? "Copied" : "Copy link"}
            </Button>

            <div className="border-border/60 mt-1 border-t pt-3">
              <Button
                type="button"
                variant="ghost"
                onClick={handleFeed}
                disabled={busy !== null || feedDisabled}
                className="min-h-11 w-full justify-start gap-2 rounded-full"
              >
                {busy === "feed" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Rss className="text-accent-fg h-4 w-4" />
                )}
                Post my verdict to Kanongram
              </Button>
              {feedDisabled && (
                <p className="text-muted px-3 pt-1 text-xs">
                  Give it a verdict first, then you can post it.
                </p>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
