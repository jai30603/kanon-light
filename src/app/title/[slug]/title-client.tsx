"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Title, Review, LibraryStatus, SessionUser } from "@/lib/types";
import { TypeBadge, GenreChip } from "@/components/ui/badge";
import { TitleRow } from "@/components/ui/title-row";
import {
  VerdictMeter,
  VerdictDistribution,
} from "@/components/ui/verdict-meter";
import { VerdictSelector } from "@/components/ui/verdict-selector";
import { StatusSelect } from "@/components/ui/status-select";
import { ReviewCard } from "@/components/ui/review-card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { Textarea } from "@/components/ui/textarea";
import { VERDICT_CONFIG, VerdictLevel } from "@/lib/verdict-config";
import {
  rateTitleAction,
  removeRatingAction,
} from "@/features/ratings/actions";
import {
  setLibraryStatusAction,
  removeFromLibraryAction,
} from "@/features/library/actions";
import {
  createReviewAction,
  deleteReviewAction,
  toggleReviewLikeAction,
} from "@/features/reviews/actions";
import { toggleTitleFavoriteAction } from "@/features/catalog/actions";
import { SocialProofBadge } from "@/components/social/social-proof-badge";
import { safeExternalHref } from "@/lib/urls";
import { usePlatformFeatures } from "@/components/ui/covers-context";
import type { SocialProofDisplay } from "@/features/social-proof/rules";
import type { VerdictSummary } from "@/features/ratings/queries";
import {
  Heart,
  Calendar,
  Layers,
  Building,
  UserCheck,
  Trash2,
  FolderHeart,
  ChevronDown,
  Clock,
  Globe,
  ShieldAlert,
  ArrowRight,
  ExternalLink,
  Tv,
  BookOpen,
  BookMarked,
  Timer,
  MessageSquare,
  Sparkles,
  Send,
  Share2,
} from "lucide-react";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn, cleanSynopsis, formatCompactCount } from "@/lib/utils";
import {
  AddToCollectionDialog,
  UserCollectionItem,
} from "@/components/collections/add-to-collection-dialog";
import { ShareVerdictDialog } from "@/components/share/share-verdict-dialog";
import { PlatformFavicon } from "@/components/ui/platform-favicon";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PublicFeaturedCollection } from "@/features/collections/queries";
import { getHeroFacts, getTitleBreadcrumb } from "./hero-facts";
import {
  HeroActionPills,
  HeroFactTiles,
  TitleBreadcrumb,
} from "./title-hero-parts";

export interface TitleClientViewProps {
  title: Title;
  currentUser?: SessionUser | null;
  initialUserRating?: VerdictLevel | null;
  initialLibraryStatus?: LibraryStatus | null;
  initialLibraryProgress?: number | null;
  verdictSummary: VerdictSummary;
  initialReviews: Array<Review & { isLikedByViewer?: boolean }>;
  relatedTitles: Title[];
  initialUserCollections?: UserCollectionItem[];
  featuredInCollections?: PublicFeaturedCollection[];
  initialIsFavorite?: boolean;
  initialFavoritesCount?: number;
  titleSocialProof?: SocialProofDisplay | null;
  reviewsSocialProof?: Record<string, SocialProofDisplay>;
  /** Server-rendered platform v2 panels shown above the main column. */
  mainTop?: React.ReactNode;
  /** Authors who carry the Trusted critic label. */
  trustedCriticIds?: string[];
  /** Shown above the reviews list (e.g. the spoiler shield note). */
  reviewsNotice?: React.ReactNode;
  /** Server-rendered platform v2 panels shown at the top of the sidebar. */
  sidebarTop?: React.ReactNode;
  /** Server-rendered franchise lineage, shown below the synopsis. */
  franchise?: React.ReactNode;
}

const subscribeToReducedMotion = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
};

const getReducedMotionSnapshot = () => {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

const getReducedMotionServerSnapshot = () => false;

export function TitleClientView({
  title,
  currentUser,
  initialUserRating = null,
  initialLibraryStatus = null,
  verdictSummary: initialSummary,
  initialReviews,
  relatedTitles,
  initialUserCollections = [],
  featuredInCollections = [],
  initialIsFavorite = false,
  initialFavoritesCount = 0,
  titleSocialProof = null,
  reviewsSocialProof = {},
  mainTop,
  sidebarTop,
  franchise,
  trustedCriticIds = [],
  reviewsNotice,
}: TitleClientViewProps) {
  const router = useRouter();
  const platformFeatures = usePlatformFeatures();
  const [showCollectionDialog, setShowCollectionDialog] = React.useState(false);
  const [showShareDialog, setShowShareDialog] = React.useState(false);
  const [showTrailerModal, setShowTrailerModal] = React.useState(false);
  const prefersReducedMotion = React.useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
  const [isSynopsisExpanded, setIsSynopsisExpanded] = React.useState(false);
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();

  const [userVerdict, setUserVerdict] = React.useState<VerdictLevel | null>(
    initialUserRating
  );
  const [libraryStatus, setLibraryStatus] =
    React.useState<LibraryStatus | null>(initialLibraryStatus);
  const [isFavorite, setIsFavorite] = React.useState(
    Boolean(initialIsFavorite)
  );
  const [favoritesCount, setFavoritesCount] = React.useState(
    initialFavoritesCount
  );
  const [isTogglingFavorite, setIsTogglingFavorite] = React.useState(false);

  const handleToggleFavorite = () => {
    requireAuth(async () => {
      if (isTogglingFavorite) return;
      const nextFav = !isFavorite;
      setIsFavorite(nextFav);
      setFavoritesCount((prev) => (nextFav ? prev + 1 : Math.max(0, prev - 1)));
      setIsTogglingFavorite(true);

      try {
        const res = await toggleTitleFavoriteAction({ titleId: title.id });
        if (res.success && res.data) {
          setIsFavorite(res.data.isFavorite);
          toast({
            title: res.data.isFavorite
              ? "Added to Favorites"
              : "Removed from Favorites",
            description: res.data.isFavorite
              ? `"${title.title}" added to your favorites.`
              : `"${title.title}" removed from your favorites.`,
            type: "success",
          });
        } else {
          setIsFavorite(!nextFav);
          setFavoritesCount((prev) =>
            nextFav ? Math.max(0, prev - 1) : prev + 1
          );
          toast({
            title: "Action Failed",
            description: res.error || "Failed to update favorite.",
            type: "danger",
          });
        }
      } catch {
        setIsFavorite(!nextFav);
        setFavoritesCount((prev) =>
          nextFav ? Math.max(0, prev - 1) : prev + 1
        );
        toast({ title: "Network error", type: "danger" });
      } finally {
        setIsTogglingFavorite(false);
      }
    });
  };
  const [isShareOpen, setIsShareOpen] = React.useState(false);
  const [reviews, setReviews] =
    React.useState<Array<Review & { isLikedByViewer?: boolean }>>(
      initialReviews
    );

  const [summary, setSummary] = React.useState<VerdictSummary>(initialSummary);

  // Identify if current user already has a review from initialReviews
  const existingInitialReview = React.useMemo(() => {
    if (!currentUser) return undefined;
    return initialReviews.find((r) => r.username === currentUser.username);
  }, [currentUser, initialReviews]);

  const existingUserReview = React.useMemo(() => {
    if (!currentUser) return undefined;
    return reviews.find((r) => r.username === currentUser.username);
  }, [currentUser, reviews]);

  // Inline Review Composer State
  const [reviewVerdict, setReviewVerdict] = React.useState<VerdictLevel>(
    existingInitialReview?.verdict || initialUserRating || 4
  );
  const [reviewBody, setReviewBody] = React.useState(
    existingInitialReview ? existingInitialReview.content : ""
  );
  const [reviewSpoiler, setReviewSpoiler] = React.useState(
    existingInitialReview ? existingInitialReview.isSpoiler : false
  );
  const [reviewShareToFeed, setReviewShareToFeed] = React.useState(true);
  const [isSubmittingReview, setIsSubmittingReview] = React.useState(false);

  // External IDs resolution for MAL
  const malId = React.useMemo(() => {
    if (!title.externalIds || title.externalIds.length === 0) return null;
    const malEntry = title.externalIds.find((e) => e.provider === "jikan");
    return malEntry ? malEntry.externalId : null;
  }, [title.externalIds]);

  // Handler: Rating Title
  const handleSelectVerdict = (verdict: VerdictLevel) => {
    requireAuth(async () => {
      const previousVerdict = userVerdict;
      setUserVerdict(verdict);
      setReviewVerdict(verdict);

      // Optimistic Summary update
      setSummary((prev) => {
        const next = { ...prev };
        if (previousVerdict) {
          if (previousVerdict === 1)
            next.v1Count = Math.max(0, next.v1Count - 1);
          if (previousVerdict === 2)
            next.v2Count = Math.max(0, next.v2Count - 1);
          if (previousVerdict === 3)
            next.v3Count = Math.max(0, next.v3Count - 1);
          if (previousVerdict === 4)
            next.v4Count = Math.max(0, next.v4Count - 1);
        } else {
          next.totalCount += 1;
        }
        if (verdict === 1) next.v1Count += 1;
        if (verdict === 2) next.v2Count += 1;
        if (verdict === 3) next.v3Count += 1;
        if (verdict === 4) next.v4Count += 1;
        return next;
      });

      const res = await rateTitleAction({ titleId: title.id, verdict });
      if (!res.success) {
        setUserVerdict(previousVerdict);
        setSummary(initialSummary);
        toast({
          title: "Failed to submit rating",
          description: res.error || "Please try again.",
          type: "danger",
        });
      } else {
        toast({
          title: "Verdict Recorded",
          description: `You rated this title as ${VERDICT_CONFIG[verdict].label}.`,
          type: "success",
        });
      }
    });
  };

  const handleRemoveRating = async () => {
    if (!currentUser || !userVerdict) return;

    const previousVerdict = userVerdict;
    setUserVerdict(null);

    // Optimistic summary update on removal
    setSummary((prev) => {
      const next = { ...prev };
      if (previousVerdict === 1) next.v1Count = Math.max(0, next.v1Count - 1);
      if (previousVerdict === 2) next.v2Count = Math.max(0, next.v2Count - 1);
      if (previousVerdict === 3) next.v3Count = Math.max(0, next.v3Count - 1);
      if (previousVerdict === 4) next.v4Count = Math.max(0, next.v4Count - 1);
      next.totalCount = Math.max(0, next.totalCount - 1);
      return next;
    });

    const res = await removeRatingAction({ titleId: title.id });
    if (!res.success) {
      setUserVerdict(previousVerdict);
      setSummary(initialSummary);
      toast({
        title: "Failed to remove rating",
        description: res.error || "Please try again.",
        type: "danger",
      });
    } else {
      toast({
        title: "Rating Removed",
        description: "Your verdict for this title has been cleared.",
        type: "info",
      });
    }
  };

  // Handler: Library Status
  const handleStatusChange = (status: LibraryStatus | null) => {
    requireAuth(async () => {
      const previous = libraryStatus;
      setLibraryStatus(status);

      if (status === null) {
        const res = await removeFromLibraryAction({ titleId: title.id });
        if (!res.success) {
          setLibraryStatus(previous);
          toast({
            title: "Failed to update library",
            description: res.error || "Please try again.",
            type: "danger",
          });
        } else {
          toast({
            title: "Removed from Library",
            description: "This title was removed from your library tracking.",
            type: "info",
          });
        }
      } else {
        const res = await setLibraryStatusAction({
          titleId: title.id,
          status,
        });
        if (!res.success) {
          setLibraryStatus(previous);
          toast({
            title: "Failed to update library",
            description: res.error || "Please try again.",
            type: "danger",
          });
        } else {
          toast({
            title: "Library Updated",
            description: `Status changed to ${status.replace("_", " ")}.`,
            type: "success",
          });
        }
      }
    });
  };

  // Handler: Submit Inline Review
  const handleSaveReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewBody.trim()) return;

    requireAuth(async () => {
      setIsSubmittingReview(true);

      try {
        const res = await createReviewAction({
          titleId: title.id,
          body: reviewBody.trim(),
          containsSpoilers: reviewSpoiler,
          verdict: reviewVerdict,
          shareToFeed: reviewShareToFeed,
        });

        if (!res.success) {
          toast({
            title: "Could not publish review",
            description: res.error || "Please try again.",
            type: "danger",
          });
        } else {
          setUserVerdict(reviewVerdict);
          toast({
            title: existingUserReview ? "Review Updated" : "Review Published",
            description: reviewShareToFeed
              ? "Your review is live and shared to Kanongram."
              : "Your review is live on this title page.",
            type: "success",
          });
          router.refresh();
        }
      } catch {
        toast({
          title: "Error",
          description: "An unexpected error occurred while saving your review.",
          type: "danger",
        });
      } finally {
        setIsSubmittingReview(false);
      }
    });
  };

  // Handler: Delete Review
  const handleDeleteReview = async (reviewId: string) => {
    const previous = reviews;
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    if (existingUserReview && existingUserReview.id === reviewId) {
      setReviewBody("");
      setReviewSpoiler(false);
    }

    const res = await deleteReviewAction({ reviewId });
    if (!res.success) {
      setReviews(previous);
      toast({
        title: "Failed to delete review",
        description: res.error || "Please try again.",
        type: "danger",
      });
    } else {
      toast({
        title: "Review Deleted",
        description: "Your review has been removed.",
        type: "info",
      });
      router.refresh();
    }
  };

  // Handler: Toggle Review Like
  const handleToggleLike = (reviewId: string) => {
    requireAuth(async () => {
      const targetRev = reviews.find((r) => r.id === reviewId);
      if (targetRev && currentUser?.username === targetRev.username) {
        toast({
          title: "Action Not Allowed",
          description: "You cannot like your own post.",
          type: "danger",
        });
        return;
      }

      setReviews((prev) =>
        prev.map((rev) => {
          if (rev.id === reviewId) {
            const isCurrentlyLiked = rev.isLikedByViewer ?? false;
            return {
              ...rev,
              isLikedByViewer: !isCurrentlyLiked,
              likes: isCurrentlyLiked
                ? Math.max(0, rev.likes - 1)
                : rev.likes + 1,
            };
          }
          return rev;
        })
      );

      const res = await toggleReviewLikeAction({ reviewId });
      if (!res.success) {
        router.refresh();
        toast({
          title: "Could not update like",
          description: res.error || "Please try again.",
          type: "danger",
        });
      }
    });
  };

  const isAnime = title.type === "anime";
  // Studio names link to /studio/[slug] when the Studio pages switch is on.
  const studioLinks = platformFeatures.studioPages
    ? (title.studioLinks ?? [])
    : [];
  const linkedStudioNames = new Set(studioLinks.map((s) => s.name));
  const otherCredits = (title.studiosOrAuthors ?? []).filter(
    (name) => !linkedStudioNames.has(name)
  );
  const creditsLabel = isAnime ? "Studio" : "Author / Artist";
  const CreditsIcon = isAnime ? Building : UserCheck;

  const distribution: VerdictDistribution = {
    1: summary.v1Count,
    2: summary.v2Count,
    3: summary.v3Count,
    4: summary.v4Count,
    5: summary.v5Count,
    6: summary.v6Count,
  };

  const encodedTitle = encodeURIComponent(title.title);
  const whereToWatchOrReadTitle = isAnime ? "Where to Watch" : "Where to Read";

  return (
    <div className="animate-fade-up w-full flex-1 pb-12">
      {/* Backdrop & Cinematic Hero Header */}
      <section className="border-border bg-surface relative flex min-h-[460px] w-full flex-col justify-end overflow-hidden border-b md:min-h-[520px] lg:min-h-[580px]">
        {/* Layer 1: Backdrop Media (YouTube loop or Generated Gradient) */}
        {title.trailerYoutubeId && !prefersReducedMotion ? (
          <div className="pointer-events-none absolute inset-0 h-full w-full scale-105 overflow-hidden opacity-80 transition-opacity md:opacity-90">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${title.trailerYoutubeId}?autoplay=1&mute=1&loop=1&playlist=${title.trailerYoutubeId}&controls=0&showinfo=0&rel=0&iv_load_policy=3&modestbranding=1&disablekb=1&fs=0&playsinline=1`}
              title={`${title.title} Backdrop Trailer`}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              className="pointer-events-none absolute top-1/2 left-1/2 h-[180%] w-[180%] -translate-x-1/2 -translate-y-1/2 border-0 object-cover md:h-[150%] md:w-[150%]"
            />
          </div>
        ) : (
          /* Generated Fallback Gradient Overlay (No external images) */
          <div
            className={cn(
              "pointer-events-none absolute inset-0 bg-gradient-to-b opacity-50",
              title.backdropGradient
            )}
          />
        )}

        {/* Layer 1b: palette aurora wash, drifting slowly */}
        <div
          aria-hidden="true"
          className="app-aurora animate-aurora pointer-events-none absolute -inset-[10%]"
        />

        {/* Layer 2: Multi-Stop Scrim Gradient Overlays (Ensures high contrast while keeping video vivid) */}
        <div className="from-background via-background/70 pointer-events-none absolute inset-0 bg-gradient-to-t to-transparent" />
        <div className="from-background/85 via-background/40 pointer-events-none absolute inset-0 bg-gradient-to-r to-transparent" />

        {/* Layer 3: Hero Content (Bottom-anchored cinematic structure) */}
        <div className="relative mx-auto w-full max-w-7xl px-4 pt-20 pb-8 sm:px-6 md:pt-28 md:pb-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:gap-8">
            {/* Poster Cover */}
            <div className="border-glass-border glow-primary animate-fade-up mx-auto w-36 shrink-0 overflow-hidden rounded-2xl border shadow-2xl sm:w-44 md:mx-0 md:w-52">
              <GeneratedCover
                id={title.id}
                title={title.title}
                type={title.type}
                year={title.year}
                format={title.format}
                coverUrl={title.coverImageUrl}
                size="lg"
                aspectRatio="poster"
                showTypeBadge={true}
                showDetails={true}
                className="w-full shadow-2xl"
              />
            </div>

            {/* Title Info & Actions */}
            <div className="min-w-0 flex-1 space-y-3.5 text-center md:text-left">
              {/* Breadcrumb */}
              <TitleBreadcrumb items={getTitleBreadcrumb(title)} />

              {/* Type, Year & Format Row */}
              <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                <TypeBadge type={title.type} size="default" />
                {title.year && (
                  <span className="text-text-secondary border-border bg-surface-2 rounded-md border px-2 py-0.5 font-mono text-xs">
                    {title.year}
                  </span>
                )}
                {title.format && (
                  <span className="text-text-secondary border-border bg-surface-2 rounded-md border px-2 py-0.5 font-mono text-xs">
                    {title.format}
                  </span>
                )}
              </div>

              {/* Title Name & Native */}
              <div>
                <h1 className="font-heading text-text text-2xl font-black tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
                  {title.title}
                </h1>
                {title.nativeTitle && title.nativeTitle !== title.title && (
                  <p className="text-muted mt-1 font-mono text-xs sm:text-sm">
                    {title.nativeTitle}
                  </p>
                )}
              </div>

              {/* Genre Chips */}
              {title.genres && title.genres.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 md:justify-start">
                  {title.genres.map((g) => (
                    <GenreChip key={g} genre={g} />
                  ))}
                </div>
              )}

              {/* Fact Tiles (only facts with data) */}
              <HeroFactTiles facts={getHeroFacts(title)} />

              {/* Action Pills Row */}
              <div className="pt-2">
                <HeroActionPills
                  hasTrailer={Boolean(title.trailerYoutubeId)}
                  onWatchTrailer={() => setShowTrailerModal(true)}
                  onAddToCollection={() => {
                    requireAuth(() => {
                      setShowCollectionDialog(true);
                    });
                  }}
                  onShare={() => setShowShareDialog(true)}
                  leading={
                    <StatusSelect
                      status={libraryStatus}
                      mediaType={title.type}
                      onChange={handleStatusChange}
                    />
                  }
                  favorite={(() => {
                    const formattedFavs = formatCompactCount(favoritesCount);
                    const showFavsCount = favoritesCount > 0;
                    const fullFavsText = `${favoritesCount.toLocaleString()} ${favoritesCount === 1 ? "favorite" : "favorites"}`;
                    return (
                      <Button
                        type="button"
                        variant={isFavorite ? "destructive" : "outline"}
                        size="default"
                        onClick={handleToggleFavorite}
                        disabled={isTogglingFavorite}
                        title={fullFavsText}
                        aria-label={
                          isFavorite
                            ? `Remove from favorites${showFavsCount ? ` (${fullFavsText})` : ""}`
                            : `Add to favorites${showFavsCount ? ` (${fullFavsText})` : ""}`
                        }
                        className={cn(
                          "min-h-11 gap-1.5 px-5 font-semibold",
                          isFavorite && "border-rose bg-rose text-white"
                        )}
                      >
                        <Heart
                          className={cn(
                            "h-4 w-4",
                            isFavorite && "fill-current text-white"
                          )}
                        />
                        <span>
                          {isFavorite ? "Favorited" : "Favorite"}
                          {showFavsCount && (
                            <span className="ml-1 font-mono text-xs tabular-nums opacity-90">
                              ({formattedFavs})
                            </span>
                          )}
                        </span>
                      </Button>
                    );
                  })()}
                />
              </div>

              {/* Title Favorites Social Proof Badge */}
              {titleSocialProof && (
                <div className="pt-2">
                  <SocialProofBadge proof={titleSocialProof} verb="Favorited" />
                </div>
              )}

              {/* Add to Collection Modal */}
              <AddToCollectionDialog
                open={showCollectionDialog}
                onOpenChange={setShowCollectionDialog}
                titleId={title.id}
                titleName={title.title}
                collections={initialUserCollections}
              />

              {/* Share & Export Modal */}
              <ShareVerdictDialog
                open={showShareDialog}
                onOpenChange={setShowShareDialog}
                title={title}
                distribution={distribution}
                currentUser={currentUser}
                userVerdict={userVerdict}
              />

              {/* Full Trailer Lightbox Modal */}
              {title.trailerYoutubeId && (
                <Dialog
                  open={showTrailerModal}
                  onOpenChange={setShowTrailerModal}
                >
                  <DialogContent className="border-border bg-surface max-w-4xl p-2 sm:p-4">
                    <DialogHeader className="px-2 pt-1 pb-2 text-left">
                      <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
                        <Tv className="text-accent-fg h-4 w-4" />
                        <span>{title.title} — Official Trailer</span>
                      </DialogTitle>
                    </DialogHeader>
                    <div className="border-border/60 relative aspect-video w-full overflow-hidden rounded-xl border bg-black">
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${title.trailerYoutubeId}?autoplay=1&rel=0&enablejsapi=1`}
                        title={`${title.title} Official Trailer`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        className="absolute inset-0 h-full w-full border-0"
                      />
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Layout */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Synopsis, Verdict Meter, Inline Review Composer, Community Reviews, Related Titles */}
          <div className="space-y-8 lg:col-span-8">
            {mainTop}
            {/* Synopsis Section */}
            <section className="glass space-y-3 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]">
              <h2 className="font-heading text-text text-base font-bold">
                Synopsis & Background
              </h2>
              <div className="space-y-2">
                <p
                  className={cn(
                    "text-text-secondary text-xs leading-relaxed whitespace-pre-line transition-all sm:text-sm",
                    !isSynopsisExpanded && "line-clamp-4"
                  )}
                >
                  {cleanSynopsis(title.synopsis)}
                </p>
                {cleanSynopsis(title.synopsis).length > 200 && (
                  <button
                    type="button"
                    onClick={() => setIsSynopsisExpanded(!isSynopsisExpanded)}
                    className="text-accent-fg flex cursor-pointer items-center gap-1 pt-1 font-mono text-xs font-semibold transition-colors hover:opacity-80"
                  >
                    <span>
                      {isSynopsisExpanded ? "Show less" : "Show more"}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-3.5 w-3.5 transition-transform duration-200",
                        isSynopsisExpanded && "rotate-180"
                      )}
                    />
                  </button>
                )}
              </div>
            </section>

            {franchise}

            {/* Verdict Gauge Section (Top of main reviews area) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-text text-sm font-semibold">
                  Community Verdict
                </h3>
                <button
                  type="button"
                  onClick={() => setIsShareOpen(true)}
                  className="border-border bg-surface-2/70 text-text-secondary hover:text-text hover:bg-surface-2 flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
                  title="Share or Export Community Verdict"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>
              </div>
              <VerdictMeter distribution={distribution} />
            </section>

            {/* Inline Review Composer (Directly below VerdictMeter) */}
            <section
              id="review-composer"
              className="glass space-y-4 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]"
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="text-accent-fg h-4 w-4 shrink-0" />
                  <h3 className="font-heading text-text text-sm font-bold">
                    {existingUserReview ? "Edit Your Review" : "Write a Review"}
                  </h3>
                </div>
                {userVerdict && (
                  <button
                    type="button"
                    onClick={handleRemoveRating}
                    className="text-danger flex cursor-pointer items-center gap-1 self-start text-[11px] font-medium hover:underline sm:self-auto"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear Rating
                  </button>
                )}
              </div>

              {/* Verdict Picker */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-text-secondary font-mono text-xs uppercase">
                    Your Verdict Tier
                  </label>
                  {userVerdict && (
                    <span className="text-muted font-mono text-[11px]">
                      Currently: {VERDICT_CONFIG[userVerdict].label}
                    </span>
                  )}
                </div>
                <VerdictSelector
                  value={reviewVerdict}
                  onChange={(v) => {
                    setReviewVerdict(v);
                    handleSelectVerdict(v);
                  }}
                />
              </div>

              {/* Review Form */}
              <form onSubmit={handleSaveReview} className="space-y-3 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="review-body-input"
                      className="text-text-secondary font-mono text-xs uppercase"
                    >
                      Review Thoughts
                    </label>
                    <span className="text-muted font-mono text-[11px]">
                      {reviewBody.length}/2000
                    </span>
                  </div>
                  <Textarea
                    id="review-body-input"
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    placeholder="Share your impressions, animation quality, story pacing, characters, or standout moments..."
                    rows={4}
                    maxLength={2000}
                    className="w-full"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="inline-spoiler-check"
                        checked={reviewSpoiler}
                        onChange={(e) => setReviewSpoiler(e.target.checked)}
                        className="border-border accent-primary h-4 w-4 cursor-pointer rounded-md"
                      />
                      <label
                        htmlFor="inline-spoiler-check"
                        className="text-text-secondary cursor-pointer text-xs select-none"
                      >
                        Contains spoilers
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="inline-share-feed-check"
                        checked={reviewShareToFeed}
                        onChange={(e) => setReviewShareToFeed(e.target.checked)}
                        className="border-border accent-primary h-4 w-4 cursor-pointer rounded-md"
                      />
                      <label
                        htmlFor="inline-share-feed-check"
                        className="text-text-secondary cursor-pointer text-xs select-none"
                      >
                        Share to Kanongram
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {existingUserReview && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          handleDeleteReview(existingUserReview.id)
                        }
                        className="text-danger hover:text-danger hover:bg-danger/10 text-xs"
                      >
                        Delete Review
                      </Button>
                    )}
                    <Button
                      type="submit"
                      variant="default"
                      size="sm"
                      disabled={isSubmittingReview || !reviewBody.trim()}
                      className="min-h-[36px] gap-1.5 font-medium"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        {isSubmittingReview
                          ? "Saving..."
                          : existingUserReview
                            ? "Update Review"
                            : "Publish Review"}
                      </span>
                    </Button>
                  </div>
                </div>
              </form>
            </section>

            {/* Community Reviews Section (Directly below Inline Composer) */}
            <section className="space-y-4">
              <div>
                <h2 className="font-heading text-text text-lg font-bold">
                  Community Reviews ({reviews.length})
                </h2>
                <p className="text-muted text-xs">
                  Authentic verdicts and detailed breakdowns from verified
                  members.
                </p>
              </div>

              {reviewsNotice}

              {reviews.length === 0 ? (
                <div className="border-border bg-surface text-muted rounded-2xl border border-dashed p-8 text-center text-xs">
                  No community reviews logged yet. Be the first to share your
                  verdict above!
                </div>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <ReviewCard
                      key={rev.id}
                      review={rev}
                      currentUser={currentUser}
                      socialProof={reviewsSocialProof?.[rev.id]}
                      isTrustedCritic={Boolean(
                        rev.userId && trustedCriticIds.includes(rev.userId)
                      )}
                      isOwner={Boolean(
                        currentUser && currentUser.username === rev.username
                      )}
                      onLike={() => handleToggleLike(rev.id)}
                      onDelete={
                        currentUser && currentUser.username === rev.username
                          ? () => handleDeleteReview(rev.id)
                          : undefined
                      }
                    />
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

          {/* Right Column: Sidebar (Where to Watch/Read, Featured Collections, Production Details) */}
          <aside className="space-y-6 lg:col-span-4">
            {sidebarTop}
            {/* Where to Watch / Where to Read Module */}
            <div className="glass space-y-3 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]">
              <div className="flex items-center gap-2">
                <ExternalLink className="text-accent-fg h-4 w-4 shrink-0" />
                <h3 className="font-heading text-text text-sm font-bold">
                  {whereToWatchOrReadTitle}
                </h3>
              </div>
              <p className="text-muted text-xs">
                Search and official database links for this title.
              </p>

              <div className="space-y-2 pt-1">
                {/* Official Streaming Links if Available */}
                {title.streamingLinks && title.streamingLinks.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-muted block font-mono text-[10px] tracking-wider uppercase">
                      Official Streaming Sources
                    </span>
                    {title.streamingLinks.map((stream) => {
                      const safeHref = safeExternalHref(stream.url);
                      if (!safeHref) return null;
                      return (
                        <a
                          key={stream.id || stream.url}
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer nofollow ugc"
                          className="bg-surface-2/80 hover:bg-surface-2 border-border/80 group flex items-center justify-between gap-3 rounded-xl border p-2.5 transition-colors"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <PlatformFavicon
                              platformName={stream.platformName}
                              url={safeHref}
                              fallbackType={isAnime ? "anime" : "manga"}
                            />
                            <div className="min-w-0">
                              <span className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold">
                                {stream.platformName}
                              </span>
                              <span className="text-muted block truncate font-mono text-[10px]">
                                Official source link
                              </span>
                            </div>
                          </div>
                          <ExternalLink className="text-muted group-hover:text-accent-fg h-3.5 w-3.5 shrink-0 transition-colors" />
                        </a>
                      );
                    })}
                    <div className="border-border/40 border-t pt-1" />
                  </div>
                )}

                {/* Generic Search Links Fallback */}
                {isAnime ? (
                  <a
                    href={`https://www.crunchyroll.com/search?q=${encodedTitle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-surface-2/60 hover:bg-surface-2 border-border/70 group flex items-center justify-between gap-3 rounded-xl border p-2.5 transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlatformFavicon
                        platformName="Crunchyroll"
                        url="https://crunchyroll.com"
                        fallbackType="anime"
                      />
                      <div className="min-w-0">
                        <span className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold">
                          Search on Crunchyroll
                        </span>
                        <span className="text-muted block truncate font-mono text-[10px]">
                          Streaming service search
                        </span>
                      </div>
                    </div>
                    <ExternalLink className="text-muted group-hover:text-accent-fg h-3.5 w-3.5 shrink-0 transition-colors" />
                  </a>
                ) : (
                  <a
                    href={`https://mangadex.org/search?q=${encodedTitle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-surface-2/60 hover:bg-surface-2 border-border/70 group flex items-center justify-between gap-3 rounded-xl border p-2.5 transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlatformFavicon
                        platformName="MangaDex"
                        url="https://mangadex.org"
                        fallbackType="manga"
                      />
                      <div className="min-w-0">
                        <span className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold">
                          Search on MangaDex
                        </span>
                        <span className="text-muted block truncate font-mono text-[10px]">
                          Manga & manhwa database search
                        </span>
                      </div>
                    </div>
                    <ExternalLink className="text-muted group-hover:text-accent-fg h-3.5 w-3.5 shrink-0 transition-colors" />
                  </a>
                )}

                {/* MyAnimeList link if real externalId exists */}
                {malId && (
                  <a
                    href={
                      isAnime
                        ? `https://myanimelist.net/anime/${malId}`
                        : `https://myanimelist.net/manga/${malId}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-surface-2/60 hover:bg-surface-2 border-border/70 group flex items-center justify-between gap-3 rounded-xl border p-2.5 transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlatformFavicon
                        platformName="MyAnimeList"
                        url="https://myanimelist.net"
                        fallbackType={isAnime ? "anime" : "manga"}
                      />
                      <div className="min-w-0">
                        <span className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold">
                          View on MyAnimeList
                        </span>
                        <span className="text-muted block truncate font-mono text-[10px]">
                          Canonical MAL entry #{malId}
                        </span>
                      </div>
                    </div>
                    <ExternalLink className="text-muted group-hover:text-accent-fg h-3.5 w-3.5 shrink-0 transition-colors" />
                  </a>
                )}
              </div>
            </div>

            {/* Featured in Collections Widget */}
            {featuredInCollections && featuredInCollections.length > 0 && (
              <div className="glass space-y-3 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]">
                <div className="flex items-center gap-2">
                  <FolderHeart className="text-accent-fg h-4 w-4 shrink-0" />
                  <h3 className="font-heading text-text text-sm font-bold">
                    Featured in Collections
                  </h3>
                </div>
                <div className="space-y-2">
                  {featuredInCollections.map((col) => (
                    <Link
                      key={col.id}
                      href={`/collections/${col.id}`}
                      className="bg-surface-2/60 hover:bg-surface-2 border-border/70 group flex items-center justify-between gap-3 rounded-xl border p-2.5 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold">
                          {col.name}
                        </span>
                        <span className="text-muted block truncate font-mono text-[10px]">
                          by @{col.owner.username} • {col.itemCount}{" "}
                          {col.itemCount === 1 ? "title" : "titles"}
                        </span>
                      </div>
                      <ArrowRight className="text-muted group-hover:text-accent-fg h-3.5 w-3.5 shrink-0 transition-colors" />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Production / Publication Info Panel */}
            <div className="glass space-y-3 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]">
              <h3 className="font-heading text-muted text-xs font-semibold tracking-wider uppercase">
                Production Details
              </h3>

              <div className="space-y-2.5 text-xs">
                {title.format && (
                  <div className="border-border/40 flex items-center justify-between border-b pb-2">
                    <span className="text-muted flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5" />
                      Format
                    </span>
                    <span className="text-text font-mono font-medium">
                      {title.format}
                    </span>
                  </div>
                )}

                {title.studiosOrAuthors &&
                  title.studiosOrAuthors.length > 0 && (
                    <div className="border-border/40 flex items-center justify-between border-b pb-2">
                      <span className="text-muted flex items-center gap-1.5">
                        <CreditsIcon className="h-3.5 w-3.5" />
                        {creditsLabel}
                      </span>
                      {studioLinks.length > 0 ? (
                        <span className="text-text flex max-w-[200px] flex-wrap justify-end gap-x-1 text-right font-medium">
                          {studioLinks.map((s, i) => (
                            <React.Fragment key={s.slug}>
                              <Link
                                href={`/studio/${s.slug}`}
                                className="text-accent-fg focus-visible:ring-ring rounded hover:underline focus:outline-none focus-visible:ring-2"
                              >
                                {s.name}
                              </Link>
                              {(i < studioLinks.length - 1 ||
                                otherCredits.length > 0) && (
                                <span aria-hidden="true">,</span>
                              )}
                            </React.Fragment>
                          ))}
                          {otherCredits.length > 0 && (
                            <span>{otherCredits.join(", ")}</span>
                          )}
                        </span>
                      ) : (
                        <span className="text-text max-w-[170px] truncate text-right font-medium">
                          {title.studiosOrAuthors.join(", ")}
                        </span>
                      )}
                    </div>
                  )}

                {(title.rawStatus || title.status) && (
                  <div className="border-border/40 flex items-center justify-between border-b pb-2">
                    <span className="text-muted flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      Status
                    </span>
                    <span className="text-success border-success/30 bg-success/15 py-0.2 rounded-md border px-1.5 font-mono text-[11px] capitalize">
                      {title.rawStatus || title.status}
                    </span>
                  </div>
                )}

                {title.episodes ? (
                  <div className="border-border/40 flex items-center justify-between border-b pb-2">
                    <span className="text-muted flex items-center gap-1.5">
                      <Tv className="h-3.5 w-3.5" />
                      Episodes
                    </span>
                    <span className="text-text font-mono">
                      {title.episodes} eps
                    </span>
                  </div>
                ) : null}

                {title.chapters ? (
                  <div className="border-border/40 flex items-center justify-between border-b pb-2">
                    <span className="text-muted flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5" />
                      Chapters
                    </span>
                    <span className="text-text font-mono">
                      {title.chapters} ch
                    </span>
                  </div>
                ) : null}

                {title.volumes ? (
                  <div className="border-border/40 flex items-center justify-between border-b pb-2">
                    <span className="text-muted flex items-center gap-1.5">
                      <BookMarked className="h-3.5 w-3.5" />
                      Volumes
                    </span>
                    <span className="text-text font-mono">
                      {title.volumes} vols
                    </span>
                  </div>
                ) : null}

                {title.durationMinutes ? (
                  <div className="border-border/40 flex items-center justify-between border-b pb-2">
                    <span className="text-muted flex items-center gap-1.5">
                      <Timer className="h-3.5 w-3.5" />
                      Duration
                    </span>
                    <span className="text-text font-mono">
                      {title.durationMinutes} min / ep
                    </span>
                  </div>
                ) : null}

                {title.countryOfOrigin ? (
                  <div className="border-border/40 flex items-center justify-between border-b pb-2">
                    <span className="text-muted flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5" />
                      Origin
                    </span>
                    <span className="text-text font-mono uppercase">
                      {title.countryOfOrigin}
                    </span>
                  </div>
                ) : null}

                {title.ageRating ? (
                  <div className="border-border/40 flex items-center justify-between border-b pb-2">
                    <span className="text-muted flex items-center gap-1.5">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Age Rating
                    </span>
                    <span className="text-text font-mono text-[11px]">
                      {title.ageRating}
                    </span>
                  </div>
                ) : null}

                {(title.season || title.year) && (
                  <div className="border-border/40 flex items-center justify-between border-b pb-2">
                    <span className="text-muted flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      Premiere
                    </span>
                    <span className="text-text font-mono">
                      {title.season || title.year}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-muted flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Total Reviews
                  </span>
                  <span className="text-text font-mono font-semibold">
                    {reviews.length} community{" "}
                    {reviews.length === 1 ? "post" : "posts"}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Share / Export Verdict Dialog */}
      <ShareVerdictDialog
        open={isShareOpen}
        onOpenChange={setIsShareOpen}
        title={title}
        distribution={distribution}
        currentUser={currentUser}
        userVerdict={userVerdict}
      />
    </div>
  );
}
