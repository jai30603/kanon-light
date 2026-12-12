"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PenLine, Send, Share2, Trash2, X } from "lucide-react";
import type { Review, SessionUser, Title } from "@/lib/types";
import {
  MIN_SCORE_RATINGS,
  SCORE_LABEL,
  VERDICT_CONFIG,
  VERDICT_TIERS,
  type VerdictLevel,
} from "@/lib/verdict-config";
import type { VerdictSummary } from "@/features/ratings/queries";
import type { SocialProofDisplay } from "@/features/social-proof/rules";
import {
  rateTitleAction,
  removeRatingAction,
} from "@/features/ratings/actions";
import {
  createReviewAction,
  deleteReviewAction,
  toggleReviewLikeAction,
} from "@/features/reviews/actions";
import { VerdictSelector } from "@/components/ui/verdict-selector";
import { ReviewCard } from "@/components/ui/review-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { ShareVerdictDialog } from "@/components/share/share-verdict-dialog";
import {
  LeansChip,
  formatVerdictCount,
  summarizeScore,
} from "@/components/title/kanon-score";
import { cn } from "@/lib/utils";
import { moveVerdict, summaryToCounts } from "./title-community-data";
import {
  applyReviewFilters,
  verdictsInReviews,
  type ReviewSort,
} from "./review-filters";

type LoadedReview = Review & { isLikedByViewer?: boolean };

export interface TitleCommunityProps {
  title: Title;
  currentUser: SessionUser | null;
  summary: VerdictSummary;
  initialUserVerdict: VerdictLevel | null;
  initialReviews: LoadedReview[];
  reviewsSocialProof: Record<string, SocialProofDisplay>;
  trustedCriticIds: string[];
  /** Deep-linked review, always shown. */
  pinnedReviewId?: string | null;
  /** Upcoming titles get reviews but no verdict panel. */
  canRate: boolean;
  reviewsNotice?: React.ReactNode;
}

export function TitleCommunity({
  title,
  currentUser,
  summary,
  initialUserVerdict,
  initialReviews,
  reviewsSocialProof,
  trustedCriticIds,
  pinnedReviewId = null,
  canRate,
  reviewsNotice,
}: TitleCommunityProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();

  const [counts, setCounts] = React.useState(() => summaryToCounts(summary));
  const [userVerdict, setUserVerdict] = React.useState(initialUserVerdict);
  const [reviews, setReviews] = React.useState(initialReviews);
  const [isShareOpen, setIsShareOpen] = React.useState(false);

  const ownReview = currentUser
    ? reviews.find((r) => r.username === currentUser.username)
    : undefined;
  const [composerOpen, setComposerOpen] = React.useState(false);
  const [reviewVerdict, setReviewVerdict] = React.useState<VerdictLevel>(
    ownReview?.verdict ?? initialUserVerdict ?? 4
  );
  const [reviewBody, setReviewBody] = React.useState(ownReview?.content ?? "");
  const [reviewSpoiler, setReviewSpoiler] = React.useState(
    ownReview?.isSpoiler ?? false
  );
  const [shareToFeed, setShareToFeed] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [sort, setSort] = React.useState<ReviewSort>("top");
  const [verdictFilter, setVerdictFilter] = React.useState<VerdictLevel | null>(
    null
  );
  const [hideSpoilers, setHideSpoilers] = React.useState(false);

  const { score, total, tier } = summarizeScore(counts);
  const shown = applyReviewFilters(reviews, {
    sort,
    verdict: verdictFilter,
    hideSpoilers,
    keepId: pinnedReviewId,
  });
  const usedVerdicts = verdictsInReviews(reviews);

  function rate(verdict: VerdictLevel) {
    requireAuth(async () => {
      const previous = userVerdict;
      if (previous === verdict) return;
      setUserVerdict(verdict);
      setReviewVerdict(verdict);
      setCounts((c) => moveVerdict(c, previous, verdict));
      const res = await rateTitleAction({ titleId: title.id, verdict });
      if (!res.success) {
        setUserVerdict(previous);
        setCounts((c) => moveVerdict(c, verdict, previous));
        toast({
          title: "Couldn't save your verdict",
          description: res.error || "Please try again.",
          type: "danger",
        });
        return;
      }
      toast({
        title: `You rated it ${VERDICT_CONFIG[verdict].label}`,
        type: "success",
      });
    });
  }

  async function clearRating() {
    if (!userVerdict) return;
    const previous = userVerdict;
    setUserVerdict(null);
    setCounts((c) => moveVerdict(c, previous, null));
    const res = await removeRatingAction({ titleId: title.id });
    if (!res.success) {
      setUserVerdict(previous);
      setCounts((c) => moveVerdict(c, null, previous));
      toast({
        title: "Couldn't clear your verdict",
        description: res.error || "Please try again.",
        type: "danger",
      });
      return;
    }
    toast({ title: "Verdict cleared", type: "info" });
  }

  function openComposer() {
    requireAuth(() => {
      setComposerOpen(true);
      requestAnimationFrame(() =>
        document.getElementById("review-body-input")?.focus()
      );
    });
  }

  function saveReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewBody.trim()) return;
    requireAuth(async () => {
      setSaving(true);
      try {
        const res = await createReviewAction({
          titleId: title.id,
          body: reviewBody.trim(),
          containsSpoilers: reviewSpoiler,
          verdict: reviewVerdict,
          shareToFeed,
        });
        if (!res.success) {
          toast({
            title: "Couldn't publish your review",
            description: res.error || "Please try again.",
            type: "danger",
          });
          return;
        }
        if (userVerdict !== reviewVerdict) {
          setCounts((c) => moveVerdict(c, userVerdict, reviewVerdict));
          setUserVerdict(reviewVerdict);
        }
        setComposerOpen(false);
        toast({
          title: ownReview ? "Review updated" : "Review published",
          type: "success",
        });
        router.refresh();
      } catch {
        toast({ title: "Something went wrong", type: "danger" });
      } finally {
        setSaving(false);
      }
    });
  }

  async function deleteReview(reviewId: string) {
    const previous = reviews;
    setReviews((list) => list.filter((r) => r.id !== reviewId));
    if (ownReview?.id === reviewId) {
      setReviewBody("");
      setReviewSpoiler(false);
      setComposerOpen(false);
    }
    const res = await deleteReviewAction({ reviewId });
    if (!res.success) {
      setReviews(previous);
      toast({
        title: "Couldn't delete the review",
        description: res.error || "Please try again.",
        type: "danger",
      });
      return;
    }
    toast({ title: "Review deleted", type: "info" });
    router.refresh();
  }

  function toggleLike(reviewId: string) {
    requireAuth(async () => {
      const target = reviews.find((r) => r.id === reviewId);
      if (target && currentUser?.username === target.username) {
        toast({ title: "You can't like your own review", type: "danger" });
        return;
      }
      setReviews((list) =>
        list.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                isLikedByViewer: !r.isLikedByViewer,
                likes: r.isLikedByViewer
                  ? Math.max(0, r.likes - 1)
                  : r.likes + 1,
              }
            : r
        )
      );
      const res = await toggleReviewLikeAction({ reviewId });
      if (!res.success) {
        router.refresh();
        toast({
          title: "Couldn't update the like",
          description: res.error || "Please try again.",
          type: "danger",
        });
      }
    });
  }

  const pill = (active: boolean) =>
    cn(
      "focus-visible:ring-ring inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2",
      active
        ? "bg-elevated border-border-hover text-text font-semibold"
        : "border-border-strong text-text-secondary hover:text-text"
    );

  return (
    <>
      {canRate && (
        <section
          id="verdict"
          aria-labelledby="verdict-heading"
          className="glass scroll-mt-32 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]"
        >
          <div className="flex items-start justify-between gap-3">
            <h2
              id="verdict-heading"
              className="font-heading text-text text-lg font-bold"
            >
              Community verdict
            </h2>
            <button
              type="button"
              onClick={() => setIsShareOpen(true)}
              className="border-border-strong text-text-secondary hover:text-text focus-visible:ring-ring inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium focus:outline-none focus-visible:ring-2"
            >
              <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
              Share
            </button>
          </div>

          <div className="mt-4 grid grid-cols-5 items-center gap-6">
            <div className="col-span-2 text-center">
              {score === null ? (
                <>
                  <p className="font-heading text-text text-3xl font-extrabold">
                    Not scored yet
                  </p>
                  <p className="text-text-secondary mt-2 text-xs">
                    The {SCORE_LABEL} appears after {MIN_SCORE_RATINGS} verdicts
                    ({Math.min(total, MIN_SCORE_RATINGS)}/{MIN_SCORE_RATINGS} so
                    far).
                  </p>
                </>
              ) : (
                <>
                  <p className="font-heading text-text text-6xl font-extrabold tabular-nums">
                    {score.toFixed(1)}
                    <span className="text-muted text-xl">/10</span>
                  </p>
                  <p className="text-text-secondary mt-1 text-xs">
                    {SCORE_LABEL} from {formatVerdictCount(total)}
                  </p>
                  {tier && (
                    <LeansChip
                      tier={tier}
                      prefix="Members say:"
                      className="mt-3 text-xs"
                    />
                  )}
                </>
              )}
            </div>

            <div className="col-span-3 space-y-3">
              <div
                aria-hidden="true"
                className="bg-surface-2 flex h-3 overflow-hidden rounded-full"
              >
                {total > 0 &&
                  VERDICT_TIERS.map((t) =>
                    counts[t.level] > 0 ? (
                      <div
                        key={t.key}
                        className={t.dotClass}
                        style={{ width: `${(counts[t.level] / total) * 100}%` }}
                      />
                    ) : null
                  )}
              </div>
              <ul className="grid grid-cols-3 gap-x-4 gap-y-1.5 text-xs">
                {VERDICT_TIERS.map((t) => (
                  <li key={t.key} className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={cn("h-2 w-2 rounded-full", t.dotClass)}
                    />
                    <span className="text-text-soft">{t.label}</span>
                    <span className="text-muted ml-auto tabular-nums">
                      {total > 0
                        ? `${Math.round((counts[t.level] / total) * 100)}%`
                        : "–"}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="border-border border-t pt-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    id="your-verdict-label"
                    className="text-muted text-[11px]"
                  >
                    Your verdict
                  </span>
                  {userVerdict && (
                    <button
                      type="button"
                      onClick={clearRating}
                      className="text-danger inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                    >
                      <Trash2 aria-hidden="true" className="h-3 w-3" />
                      Clear
                    </button>
                  )}
                </div>
                <div
                  role="radiogroup"
                  aria-labelledby="your-verdict-label"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {VERDICT_TIERS.map((t) => {
                    const selected = userVerdict === t.level;
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        title={t.description}
                        onClick={() => rate(t.level)}
                        className={cn(
                          "focus-visible:ring-ring inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2",
                          selected
                            ? t.chipClass
                            : "border-border-strong text-text-soft hover:border-border-hover"
                        )}
                      >
                        <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <section
        id="reviews"
        aria-labelledby="reviews-heading"
        className="scroll-mt-32 space-y-4"
      >
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2
              id="reviews-heading"
              className="font-heading text-text text-lg font-bold"
            >
              Reviews{" "}
              <span className="text-muted font-normal tabular-nums">
                {reviews.length}
              </span>
            </h2>
            <p className="text-text-secondary text-xs">
              What members think, most helpful first.
            </p>
          </div>
          {!composerOpen && (
            <Button
              type="button"
              onClick={openComposer}
              className="min-h-9 gap-1.5 rounded-full px-4 text-xs font-bold"
            >
              <PenLine aria-hidden="true" className="h-3.5 w-3.5" />
              {ownReview ? "Edit your review" : "Write a review"}
            </Button>
          )}
        </div>

        {composerOpen && (
          <form
            onSubmit={saveReview}
            aria-label={ownReview ? "Edit your review" : "Write a review"}
            className="glass space-y-4 rounded-[var(--radius-card)] border p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-text text-sm font-bold">
                {ownReview ? "Edit your review" : "Your review"}
              </span>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close the review form"
                className="text-muted hover:text-text focus-visible:ring-ring rounded-full p-1 focus:outline-none focus-visible:ring-2"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            <VerdictSelector
              value={reviewVerdict}
              onChange={setReviewVerdict}
            />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="review-body-input"
                  className="text-text-secondary text-xs font-medium"
                >
                  Your thoughts
                </label>
                <span className="text-muted text-[11px] tabular-nums">
                  {reviewBody.length}/2000
                </span>
              </div>
              <Textarea
                id="review-body-input"
                value={reviewBody}
                onChange={(e) => setReviewBody(e.target.value)}
                placeholder="Story, characters, pacing, the moments that stayed with you…"
                rows={5}
                maxLength={2000}
                className="w-full"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="text-text-secondary flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={reviewSpoiler}
                    onChange={(e) => setReviewSpoiler(e.target.checked)}
                    className="accent-primary h-4 w-4"
                  />
                  Contains spoilers
                </label>
                <label className="text-text-secondary flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={shareToFeed}
                    onChange={(e) => setShareToFeed(e.target.checked)}
                    className="accent-primary h-4 w-4"
                  />
                  Share to Kanongram
                </label>
              </div>
              <div className="flex items-center gap-2">
                {ownReview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteReview(ownReview.id)}
                    className="text-danger hover:text-danger hover:bg-danger/10 text-xs"
                  >
                    Delete
                  </Button>
                )}
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving || !reviewBody.trim()}
                  className="min-h-9 gap-1.5 rounded-full px-4"
                >
                  <Send aria-hidden="true" className="h-3.5 w-3.5" />
                  {saving ? "Saving…" : ownReview ? "Update" : "Publish"}
                </Button>
              </div>
            </div>
          </form>
        )}

        {reviews.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Sort reviews" className="flex gap-2">
              <button
                type="button"
                aria-pressed={sort === "top"}
                onClick={() => setSort("top")}
                className={pill(sort === "top")}
              >
                Top
              </button>
              <button
                type="button"
                aria-pressed={sort === "newest"}
                onClick={() => setSort("newest")}
                className={pill(sort === "newest")}
              >
                Newest
              </button>
            </div>
            {usedVerdicts.length > 1 && (
              <>
                <span aria-hidden="true" className="bg-border mx-1 h-4 w-px" />
                <div
                  role="group"
                  aria-label="Filter by verdict"
                  className="flex flex-wrap gap-2"
                >
                  <button
                    type="button"
                    aria-pressed={verdictFilter === null}
                    onClick={() => setVerdictFilter(null)}
                    className={pill(verdictFilter === null)}
                  >
                    All verdicts
                  </button>
                  {usedVerdicts.map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={verdictFilter === v}
                      onClick={() =>
                        setVerdictFilter(verdictFilter === v ? null : v)
                      }
                      className={cn(
                        pill(verdictFilter === v),
                        VERDICT_CONFIG[v].textClass
                      )}
                    >
                      {VERDICT_CONFIG[v].label}
                    </button>
                  ))}
                </div>
              </>
            )}
            {reviews.some((r) => r.isSpoiler) && (
              <label className="text-text-secondary ml-auto flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  role="switch"
                  checked={hideSpoilers}
                  onChange={(e) => setHideSpoilers(e.target.checked)}
                  className="accent-primary h-4 w-4"
                />
                Hide spoilers
              </label>
            )}
          </div>
        )}

        {reviewsNotice}

        {reviews.length === 0 ? (
          <div className="border-border text-text-secondary rounded-[var(--radius-card)] border border-dashed p-8 text-center text-sm">
            No reviews yet.{" "}
            <button
              type="button"
              onClick={openComposer}
              className="text-accent-fg font-semibold hover:underline"
            >
              Be the first to write one
            </button>
            .
          </div>
        ) : shown.length === 0 ? (
          <p className="text-text-secondary text-sm">
            No reviews match these filters.
          </p>
        ) : (
          <div className="space-y-3">
            {shown.map((rev) => {
              const mine = currentUser?.username === rev.username;
              return (
                <ReviewCard
                  key={rev.id}
                  review={rev}
                  currentUser={currentUser}
                  socialProof={reviewsSocialProof[rev.id]}
                  isTrustedCritic={Boolean(
                    rev.userId && trustedCriticIds.includes(rev.userId)
                  )}
                  isOwner={mine}
                  onLike={() => toggleLike(rev.id)}
                  onDelete={mine ? () => deleteReview(rev.id) : undefined}
                />
              );
            })}
          </div>
        )}
      </section>

      <ShareVerdictDialog
        open={isShareOpen}
        onOpenChange={setIsShareOpen}
        title={title}
        distribution={counts}
        currentUser={currentUser}
        userVerdict={userVerdict}
        myReview={
          ownReview
            ? { content: ownReview.content, isSpoiler: ownReview.isSpoiler }
            : null
        }
      />
    </>
  );
}
