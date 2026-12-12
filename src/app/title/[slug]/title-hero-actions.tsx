"use client";

import * as React from "react";
import { Heart, Tv } from "lucide-react";
import type { LibraryStatus, SessionUser, Title } from "@/lib/types";
import type { VerdictLevel } from "@/lib/verdict-config";
import { StatusSelect } from "@/components/ui/status-select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { toggleTitleFavoriteAction } from "@/features/catalog/actions";
import {
  setLibraryStatusAction,
  removeFromLibraryAction,
} from "@/features/library/actions";
import {
  AddToCollectionDialog,
  type UserCollectionItem,
} from "@/components/collections/add-to-collection-dialog";
import { ShareVerdictDialog } from "@/components/share/share-verdict-dialog";
import type { VerdictDistribution } from "@/components/ui/verdict-meter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn, formatCompactCount } from "@/lib/utils";
import { HeroActionPills } from "./title-hero-parts";

export interface TitleHeroActionsProps {
  title: Title;
  currentUser: SessionUser | null;
  initialLibraryStatus: LibraryStatus | null;
  initialIsFavorite: boolean;
  initialFavoritesCount: number;
  collections: UserCollectionItem[];
  distribution: VerdictDistribution;
  userVerdict: VerdictLevel | null;
  /** Upcoming titles can't be rated yet, so there is no Rate it link. */
  canRate: boolean;
  /** The viewer's own review, for the share card quote. */
  myReview?: { content: string; isSpoiler: boolean } | null;
}

export function TitleHeroActions({
  title,
  currentUser,
  initialLibraryStatus,
  initialIsFavorite,
  initialFavoritesCount,
  collections,
  distribution,
  userVerdict,
  canRate,
  myReview,
}: TitleHeroActionsProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [libraryStatus, setLibraryStatus] =
    React.useState<LibraryStatus | null>(initialLibraryStatus);
  const [isFavorite, setIsFavorite] = React.useState(initialIsFavorite);
  const [favoritesCount, setFavoritesCount] = React.useState(
    initialFavoritesCount
  );
  const [isTogglingFavorite, setIsTogglingFavorite] = React.useState(false);
  const [showCollectionDialog, setShowCollectionDialog] = React.useState(false);
  const [showShareDialog, setShowShareDialog] = React.useState(false);
  const [showTrailerModal, setShowTrailerModal] = React.useState(false);

  const handleToggleFavorite = () => {
    requireAuth(async () => {
      if (isTogglingFavorite) return;
      const nextFav = !isFavorite;
      const rollback = () => {
        setIsFavorite(!nextFav);
        setFavoritesCount((prev) =>
          nextFav ? Math.max(0, prev - 1) : prev + 1
        );
      };
      setIsFavorite(nextFav);
      setFavoritesCount((prev) => (nextFav ? prev + 1 : Math.max(0, prev - 1)));
      setIsTogglingFavorite(true);
      try {
        const res = await toggleTitleFavoriteAction({ titleId: title.id });
        if (res.success && res.data) {
          setIsFavorite(res.data.isFavorite);
          toast({
            title: res.data.isFavorite
              ? "Added to favorites"
              : "Removed from favorites",
            type: "success",
          });
        } else {
          rollback();
          toast({
            title: "Couldn't update favorites",
            description: res.error || "Please try again.",
            type: "danger",
          });
        }
      } catch {
        rollback();
        toast({ title: "Network error", type: "danger" });
      } finally {
        setIsTogglingFavorite(false);
      }
    });
  };

  const handleStatusChange = (status: LibraryStatus | null) => {
    requireAuth(async () => {
      const previous = libraryStatus;
      setLibraryStatus(status);
      const res =
        status === null
          ? await removeFromLibraryAction({ titleId: title.id })
          : await setLibraryStatusAction({ titleId: title.id, status });
      if (!res.success) {
        setLibraryStatus(previous);
        toast({
          title: "Couldn't update your library",
          description: res.error || "Please try again.",
          type: "danger",
        });
        return;
      }
      toast({
        title:
          status === null
            ? "Removed from your library"
            : `Library: ${status.replace("_", " ")}`,
        type: status === null ? "info" : "success",
      });
    });
  };

  const fullFavsText = `${favoritesCount.toLocaleString("en-US")} ${favoritesCount === 1 ? "favorite" : "favorites"}`;

  return (
    <>
      <HeroActionPills
        hasTrailer={Boolean(title.trailerYoutubeId)}
        onWatchTrailer={() => setShowTrailerModal(true)}
        onAddToCollection={() => {
          requireAuth(() => {
            setShowCollectionDialog(true);
          });
        }}
        onShare={() => setShowShareDialog(true)}
        rateHref={canRate ? "#verdict" : undefined}
        leading={
          <StatusSelect
            status={libraryStatus}
            mediaType={title.type}
            onChange={handleStatusChange}
          />
        }
        favorite={
          <Button
            type="button"
            variant="outline"
            onClick={handleToggleFavorite}
            disabled={isTogglingFavorite}
            title={fullFavsText}
            aria-pressed={isFavorite}
            aria-label={`${isFavorite ? "Remove from favorites" : "Add to favorites"} (${fullFavsText})`}
            className={cn(
              "min-h-11 gap-1.5 rounded-full px-4 font-semibold",
              isFavorite && "border-rose text-rose"
            )}
          >
            <Heart
              aria-hidden="true"
              className={cn("h-4 w-4", isFavorite && "fill-current")}
            />
            <span className="tabular-nums">
              {favoritesCount > 0
                ? formatCompactCount(favoritesCount)
                : "Favorite"}
            </span>
          </Button>
        }
      />

      <AddToCollectionDialog
        open={showCollectionDialog}
        onOpenChange={setShowCollectionDialog}
        titleId={title.id}
        titleName={title.title}
        collections={collections}
      />
      <ShareVerdictDialog
        open={showShareDialog}
        onOpenChange={setShowShareDialog}
        title={title}
        distribution={distribution}
        currentUser={currentUser}
        userVerdict={userVerdict}
        myReview={myReview}
      />
      {title.trailerYoutubeId && (
        <Dialog open={showTrailerModal} onOpenChange={setShowTrailerModal}>
          <DialogContent className="border-border bg-surface max-w-4xl p-2 sm:p-4">
            <DialogHeader className="px-2 pt-1 pb-2 text-left">
              <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Tv aria-hidden="true" className="text-accent-fg h-4 w-4" />
                <span>{title.title} — Official Trailer</span>
              </DialogTitle>
            </DialogHeader>
            <div className="border-border/60 relative aspect-video w-full overflow-hidden rounded-xl border bg-black">
              {showTrailerModal && (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${title.trailerYoutubeId}?autoplay=1&rel=0`}
                  title={`${title.title} Official Trailer`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full border-0"
                />
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
