"use client";

import * as React from "react";
import { Title, Review, LibraryStatus } from "@/lib/types";
import { TypeBadge, RatingBadge, GenreChip } from "@/components/ui/badge";
import { TitleRow } from "@/components/ui/title-row";
import { VerdictMeter } from "@/components/ui/verdict-meter";
import { VerdictSelector } from "@/components/ui/verdict-selector";
import { StatusSelect } from "@/components/ui/status-select";
import { ReviewCard } from "@/components/ui/review-card";
import { Button } from "@/components/ui/button";
import { SampleDataNote } from "@/components/ui/sample-data-note";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { VERDICT_CONFIG, VerdictLevel } from "@/lib/verdict-config";
import {
  Heart,
  Star,
  Sparkles,
  Calendar,
  Layers,
  Building,
  UserCheck,
  Languages,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface TitleClientViewProps {
  title: Title;
  initialReviews: Review[];
  relatedTitles: Title[];
}

export function TitleClientView({
  title,
  initialReviews,
  relatedTitles,
}: TitleClientViewProps) {
  const [userVerdict, setUserVerdict] = React.useState<VerdictLevel | null>(
    null
  );
  const [libraryStatus, setLibraryStatus] =
    React.useState<LibraryStatus | null>(null);
  const [isFavorite, setIsFavorite] = React.useState(false);
  const [reviews, setReviews] = React.useState<Review[]>(initialReviews);

  // Review Dialog State
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [newReviewVerdict, setNewReviewVerdict] =
    React.useState<VerdictLevel>(4);
  const [newReviewContent, setNewReviewContent] = React.useState("");
  const [newReviewSpoiler, setNewReviewSpoiler] = React.useState(false);

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReviewContent.trim()) return;

    const created: Review = {
      id: `r-${Date.now()}`,
      titleSlug: title.slug,
      titleName: title.title,
      titleType: title.type,
      username: "kanon_pilot",
      displayName: "Aoi Kisaragi",
      userInitials: "AK",
      userColor: "text-primary",
      verdict: newReviewVerdict,
      content: newReviewContent.trim(),
      isSpoiler: newReviewSpoiler,
      createdAt: "Just now",
      likes: 1,
      replies: 0,
    };

    setReviews([created, ...reviews]);
    setUserVerdict(newReviewVerdict);
    setNewReviewContent("");
    setDialogOpen(false);
  };

  const isAnime = title.type === "anime";
  const creditsLabel = isAnime ? "Studio" : "Author / Artist";
  const CreditsIcon = isAnime ? Building : UserCheck;

  return (
    <div className="bg-background w-full flex-1 pb-12">
      {/* Backdrop & Hero Header */}
      <section className="border-border bg-surface/50 relative overflow-hidden border-b">
        {/* Generated Backdrop Gradient Overlay (No external images) */}
        <div
          className={cn(
            "pointer-events-none absolute inset-0 bg-gradient-to-b opacity-40",
            title.backdropGradient
          )}
        />
        <div className="from-background via-background/80 absolute inset-0 bg-gradient-to-t to-transparent" />

        <div className="relative mx-auto max-w-7xl px-4 pt-8 pb-10 sm:px-6 sm:pt-12 sm:pb-12">
          <div className="flex flex-col items-start gap-6 md:flex-row md:gap-8">
            {/* Poster Cover Placeholder */}
            <div className="mx-auto w-40 shrink-0 shadow-2xl sm:w-48 md:mx-0 md:w-56">
              <div
                className={cn(
                  "border-border relative flex aspect-[2/3] w-full flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border bg-gradient-to-br p-4",
                  title.coverGradient
                )}
              >
                <div className="flex items-center justify-between">
                  <TypeBadge type={title.type} size="sm" />
                  <RatingBadge score={title.score} />
                </div>

                <div className="my-auto text-center">
                  <div className="bg-surface/40 text-text-secondary mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full border border-white/10">
                    <Sparkles className="text-primary h-5 w-5" />
                  </div>
                  <h2 className="font-heading text-text line-clamp-3 text-base font-bold">
                    {title.title}
                  </h2>
                </div>

                <div className="text-muted text-center font-mono text-[10px]">
                  #{title.rank} on Kanon
                </div>
              </div>
            </div>

            {/* Title Info & Actions */}
            <div className="min-w-0 flex-1 space-y-4 text-center md:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                <TypeBadge type={title.type} size="default" />
                <span className="text-text-secondary border-border bg-surface-2 rounded-[var(--radius-button)] border px-2 py-0.5 font-mono text-xs">
                  {title.year}
                </span>
                <span className="text-text-secondary border-border bg-surface-2 rounded-[var(--radius-button)] border px-2 py-0.5 font-mono text-xs">
                  {title.format}
                </span>
                <span className="text-success border-success/30 bg-success/15 rounded-[var(--radius-button)] border px-2 py-0.5 font-mono text-xs capitalize">
                  {title.status}
                </span>
              </div>

              <div>
                <h1 className="font-heading text-text text-2xl font-black tracking-tight sm:text-3xl md:text-4xl">
                  {title.title}
                </h1>
                {title.nativeTitle && title.nativeTitle !== title.title && (
                  <p className="text-muted mt-1 font-mono text-xs sm:text-sm">
                    {title.nativeTitle}
                  </p>
                )}
              </div>

              {/* Genre Chips */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 md:justify-start">
                {title.genres.map((g) => (
                  <GenreChip key={g} genre={g} />
                ))}
              </div>

              {/* Action Buttons Row */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 md:justify-start">
                <StatusSelect
                  status={libraryStatus}
                  mediaType={title.type}
                  onChange={(s) => setLibraryStatus(s)}
                />

                {/* Rate / Verdict Modal */}
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                  <DialogTrigger asChild>
                    <Button
                      variant={userVerdict ? "default" : "secondary"}
                      size="default"
                      className="min-h-[36px] gap-1.5"
                    >
                      <Star
                        className={cn("h-4 w-4", userVerdict && "fill-current")}
                      />
                      <span>
                        {userVerdict
                          ? `Verdict: ${VERDICT_CONFIG[userVerdict].label}`
                          : "Rate"}
                      </span>
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-md">
                    <DialogHeader>
                      <DialogTitle>Rate {title.title}</DialogTitle>
                    </DialogHeader>
                    <SampleDataNote
                      variant="card"
                      label="Sample Review Form: Phase 5 backend reviews and rating sync will be enabled in next release."
                    />
                    <form onSubmit={handleAddReview} className="space-y-4 pt-2">
                      <div className="space-y-2">
                        <label className="text-text text-xs font-semibold">
                          Choose Your Verdict Tier
                        </label>
                        <VerdictSelector
                          value={newReviewVerdict}
                          onChange={setNewReviewVerdict}
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-text text-xs font-semibold">
                          Your Review Thoughts (Optional)
                        </label>
                        <Textarea
                          value={newReviewContent}
                          onChange={(e) => setNewReviewContent(e.target.value)}
                          placeholder="What did you love or dislike about this title?"
                          rows={4}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="spoiler-check"
                          checked={newReviewSpoiler}
                          onChange={(e) =>
                            setNewReviewSpoiler(e.target.checked)
                          }
                          className="border-border accent-primary h-4 w-4 rounded"
                        />
                        <label
                          htmlFor="spoiler-check"
                          className="text-text-secondary cursor-pointer text-xs"
                        >
                          Mark review as containing spoilers
                        </label>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setDialogOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" variant="default">
                          Publish Verdict
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>

                {/* Favorite Toggle Button */}
                <Button
                  type="button"
                  variant={isFavorite ? "destructive" : "outline"}
                  size="default"
                  onClick={() => setIsFavorite(!isFavorite)}
                  aria-label={
                    isFavorite ? "Remove from favorites" : "Add to favorites"
                  }
                  className={cn(
                    "min-h-[36px]",
                    isFavorite && "border-rose bg-rose text-white"
                  )}
                >
                  <Heart
                    className={cn(
                      "h-4 w-4",
                      isFavorite && "fill-current text-white"
                    )}
                  />
                  <span>{isFavorite ? "Favorited" : "Favorite"}</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Layout */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Synopsis, Alt Names, Reviews, Related */}
          <div className="space-y-8 lg:col-span-8">
            {/* Synopsis Section */}
            <section className="border-border bg-surface space-y-2.5 rounded-[var(--radius-card)] border p-5">
              <h2 className="font-heading text-text text-base font-bold">
                Synopsis & Background
              </h2>
              <p className="text-text-secondary text-xs leading-relaxed whitespace-pre-line sm:text-sm">
                {title.synopsis}
              </p>
            </section>

            {/* Alternate Names / Localized Titles */}
            {title.altNames && title.altNames.length > 0 && (
              <section className="border-border bg-surface/70 space-y-2 rounded-[var(--radius-card)] border p-4">
                <div className="text-text flex items-center gap-2 text-xs font-semibold">
                  <Languages className="text-primary h-4 w-4" />
                  <span>Also Known As</span>
                </div>
                <div className="text-text-secondary flex flex-wrap gap-2 text-xs">
                  {title.altNames.map((name, i) => (
                    <span
                      key={i}
                      className="bg-surface-2 border-border text-text-secondary rounded-[var(--radius-button)] border px-2 py-1 font-mono text-[11px]"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Community Reviews Section */}
            <section className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-heading text-text text-lg font-bold">
                      Community Reviews ({reviews.length})
                    </h2>
                    <SampleDataNote variant="badge" />
                  </div>
                  <SampleDataNote
                    label="Sample preview verdicts — full review engine backend scheduled for Phase 5"
                    className="mt-1"
                  />
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDialogOpen(true)}
                  className="min-h-[36px] gap-1 self-start text-xs sm:self-auto"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Write Review
                </Button>
              </div>

              {reviews.length === 0 ? (
                <div className="border-border bg-surface text-muted rounded-[var(--radius-card)] border border-dashed p-8 text-center text-xs">
                  No reviews logged yet. Be the first to share your verdict!
                </div>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <ReviewCard key={rev.id} review={rev} />
                  ))}
                </div>
              )}
            </section>

            {/* Related Titles */}
            {relatedTitles.length > 0 && (
              <TitleRow
                title="More Like This"
                subtitle={`Similar ${title.type} titles to check out`}
                items={relatedTitles}
              />
            )}
          </div>

          {/* Right Column: VerdictMeter & Metadata Sidebar */}
          <aside className="space-y-6 lg:col-span-4">
            {/* Verdict Gauge */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-heading text-muted text-xs font-semibold tracking-wider uppercase">
                  Community Breakdown
                </span>
                <SampleDataNote variant="badge" />
              </div>
              <VerdictMeter distribution={title.verdictDistribution} />
            </div>

            {/* Production / Publication Info Panel */}
            <div className="border-border bg-surface space-y-3 rounded-[var(--radius-panel)] border p-5">
              <h3 className="font-heading text-muted text-xs font-semibold tracking-wider uppercase">
                Production Details
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="border-border/40 flex items-center justify-between border-b pb-2">
                  <span className="text-muted flex items-center gap-1.5">
                    <CreditsIcon className="h-3.5 w-3.5" />
                    {creditsLabel}
                  </span>
                  <span className="text-text max-w-[170px] truncate text-right font-medium">
                    {title.studiosOrAuthors.join(", ")}
                  </span>
                </div>

                <div className="border-border/40 flex items-center justify-between border-b pb-2">
                  <span className="text-muted flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Premiere
                  </span>
                  <span className="text-text font-mono">
                    {title.season || title.year}
                  </span>
                </div>

                <div className="border-border/40 flex items-center justify-between border-b pb-2">
                  <span className="text-muted flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5" />
                    Format
                  </span>
                  <span className="text-text font-mono">{title.format}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted">Tracking State</span>
                  <SampleDataNote variant="badge" label="Mock" />
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
