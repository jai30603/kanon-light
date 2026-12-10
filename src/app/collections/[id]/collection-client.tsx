"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CollectionDetail } from "@/features/collections/queries";
import {
  shareCollectionAction,
  removeTitleFromCollectionAction,
  reorderCollectionItemsAction,
  deleteCollectionAction,
  updateCollectionAction,
  toggleCollectionDirectoryUnlistedAction,
} from "@/features/collections/actions";
import {
  adminToggleCollectionDirectoryHidden,
  adminToggleCollectionFeatured,
} from "@/features/admin/content";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { UserAvatar } from "@/components/ui/avatar";
import { TypeBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  FolderHeart,
  Globe,
  Lock,
  Share2,
  Trash2,
  Edit2,
  ArrowUp,
  ArrowDown,
  Loader2,
  Check,
  AlertCircle,
  EyeOff,
  CheckCircle2,
  Eye,
  Star,
  ShieldCheck,
  Heart,
} from "lucide-react";
import { TitlePosterFrame } from "@/components/ui/title-card";
import { cn, formatCompactCount } from "@/lib/utils";
import { computeCollectionProgress } from "@/features/collections/progress";
import { CommentsSection } from "@/components/comments/comments-section";
import { SocialProofBadge } from "@/components/social/social-proof-badge";
import type { SocialProofDisplay } from "@/features/social-proof/rules";
import { toggleCollectionLikeAction } from "@/features/collections/actions";
import { logger } from "@/lib/logger";

export interface CollectionClientProps {
  collection: CollectionDetail;
  currentUserId?: string | null;
  currentUser?: {
    id: string;
    username: string;
    displayName?: string | null;
    avatarColor?: string | null;
    role?: string;
    isSuspended?: boolean;
  } | null;
  socialProof?: SocialProofDisplay | null;
  /** Completed title ids for the viewer; null hides the progress feature. */
  viewerSeenTitleIds?: string[] | null;
}

export function CollectionClient({
  collection,
  currentUserId,
  currentUser,
  socialProof,
  viewerSeenTitleIds = null,
}: CollectionClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const isOwner = currentUserId === collection.userId;
  const isAdmin = currentUser?.role === "admin";

  const [items, setItems] = React.useState(collection.items);
  const seenSet = React.useMemo(
    () => new Set(viewerSeenTitleIds ?? []),
    [viewerSeenTitleIds]
  );
  const progress =
    viewerSeenTitleIds === null
      ? null
      : computeCollectionProgress(
          items.map((i) => i.titleId),
          seenSet
        );
  const [fadeWatched, setFadeWatched] = React.useState(false);
  const [isLiked, setIsLiked] = React.useState(
    Boolean(collection.viewerHasLiked)
  );
  const [likeCount, setLikeCount] = React.useState(collection.likeCount ?? 0);
  const [isLiking, setIsLiking] = React.useState(false);

  const handleToggleLike = () => {
    requireAuth(async () => {
      if (isLiking) return;
      const nextLiked = !isLiked;
      setIsLiked(nextLiked);
      setLikeCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));
      setIsLiking(true);

      try {
        const res = await toggleCollectionLikeAction({
          collectionId: collection.id,
        });
        if (res.success && res.data) {
          setIsLiked(res.data.liked);
          setLikeCount(res.data.likeCount);
        } else {
          setIsLiked(!nextLiked);
          setLikeCount((prev) =>
            nextLiked ? Math.max(0, prev - 1) : prev + 1
          );
          toast({
            title: "Action Failed",
            description: res.error || "Failed to update like.",
            type: "danger",
          });
        }
      } catch {
        setIsLiked(!nextLiked);
        setLikeCount((prev) => (nextLiked ? Math.max(0, prev - 1) : prev + 1));
        toast({ title: "Network error", type: "danger" });
      } finally {
        setIsLiking(false);
      }
    }, `/collections/${collection.id}`);
  };

  const [isSharing, setIsSharing] = React.useState(false);
  const [shareSuccess, setShareSuccess] = React.useState(false);
  const [shareError, setShareError] = React.useState<string | null>(null);

  // Edit State
  const [showEditDialog, setShowEditDialog] = React.useState(false);
  const [editName, setEditName] = React.useState(collection.name);
  const [editDesc, setEditDesc] = React.useState(collection.description || "");
  const [editPublic, setEditPublic] = React.useState(collection.isPublic);
  const [isSavingEdit, setIsSavingEdit] = React.useState(false);
  const [isUnlisted, setIsUnlisted] = React.useState(
    Boolean(collection.directoryUnlisted)
  );
  const [isTogglingUnlisted, setIsTogglingUnlisted] = React.useState(false);

  // Admin moderation states
  const [isAdminHidden, setIsAdminHidden] = React.useState(
    Boolean(collection.adminHiddenFromDirectory)
  );
  const [isFeatured, setIsFeatured] = React.useState(
    Boolean(collection.featuredAt)
  );
  const [isAdminActionLoading, setIsAdminActionLoading] = React.useState(false);

  const handleAdminToggleDirectoryHidden = async () => {
    if (!isAdmin || isAdminActionLoading) return;
    const nextHidden = !isAdminHidden;
    setIsAdminActionLoading(true);
    try {
      const res = await adminToggleCollectionDirectoryHidden(
        collection.id,
        nextHidden
      );
      if (res.success) {
        setIsAdminHidden(nextHidden);
        toast({
          title: nextHidden ? "Collection Hidden" : "Collection Unhidden",
          description: nextHidden
            ? "Collection hidden from public directory."
            : "Collection restored to public directory.",
          type: "success",
        });
        router.refresh();
      } else {
        toast({
          title: "Action Failed",
          description: res.error || "Failed to update visibility.",
          type: "danger",
        });
      }
    } catch {
      toast({ title: "Network error", type: "danger" });
    } finally {
      setIsAdminActionLoading(false);
    }
  };

  const handleAdminToggleFeatured = async () => {
    if (!isAdmin || isAdminActionLoading) return;
    const nextFeatured = !isFeatured;
    setIsAdminActionLoading(true);
    try {
      const res = await adminToggleCollectionFeatured(
        collection.id,
        nextFeatured
      );
      if (res.success) {
        setIsFeatured(nextFeatured);
        toast({
          title: nextFeatured ? "Collection Featured" : "Collection Unfeatured",
          description: nextFeatured
            ? "Collection is now featured in the directory."
            : "Collection is no longer featured.",
          type: "success",
        });
        router.refresh();
      } else {
        toast({
          title: "Action Failed",
          description: res.error || "Failed to update featured status.",
          type: "danger",
        });
      }
    } catch {
      toast({ title: "Network error", type: "danger" });
    } finally {
      setIsAdminActionLoading(false);
    }
  };

  const handleToggleUnlisted = async () => {
    if (!isOwner || isTogglingUnlisted) return;
    const nextState = !isUnlisted;
    setIsTogglingUnlisted(true);
    try {
      const res = await toggleCollectionDirectoryUnlistedAction({
        collectionId: collection.id,
        unlisted: nextState,
      });
      if (res.success) {
        setIsUnlisted(nextState);
        router.refresh();
      }
    } catch (err) {
      logger.error("Toggle unlisted error", err);
    } finally {
      setIsTogglingUnlisted(false);
    }
  };

  // Delete State
  const [showDeleteDialog, setShowDeleteDialog] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Remove item loading state
  const [removingId, setRemovingId] = React.useState<string | null>(null);

  const handleShareToFeed = () => {
    requireAuth(async () => {
      if (!isOwner || isSharing) return;
      setIsSharing(true);
      setShareError(null);
      setShareSuccess(false);

      try {
        const res = await shareCollectionAction({
          collectionId: collection.id,
        });
        if (res.success) {
          setShareSuccess(true);
          setTimeout(() => setShareSuccess(false), 4000);
        } else {
          setShareError(res.error || "Failed to share collection.");
        }
      } catch {
        setShareError("An unexpected error occurred.");
      } finally {
        setIsSharing(false);
      }
    });
  };

  const handleRemoveItem = async (titleId: string) => {
    if (!isOwner || removingId) return;
    setRemovingId(titleId);

    try {
      const res = await removeTitleFromCollectionAction({
        collectionId: collection.id,
        titleId,
      });
      if (res.success) {
        setItems((prev) => prev.filter((item) => item.titleId !== titleId));
        router.refresh();
      }
    } catch (err) {
      logger.error("Remove item error", err);
    } finally {
      setRemovingId(null);
    }
  };

  const handleMoveItem = async (index: number, direction: "up" | "down") => {
    if (!isOwner) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const newItems = [...items];
    const [moved] = newItems.splice(index, 1);
    newItems.splice(targetIndex, 0, moved);

    setItems(newItems);

    try {
      await reorderCollectionItemsAction({
        collectionId: collection.id,
        titleIds: newItems.map((i) => i.titleId),
      });
      router.refresh();
    } catch (err) {
      logger.error("Reorder items error", err);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;

    setIsSavingEdit(true);
    try {
      const res = await updateCollectionAction({
        collectionId: collection.id,
        name: editName.trim(),
        description: editDesc.trim() || undefined,
        isPublic: editPublic,
      });
      if (res.success) {
        setShowEditDialog(false);
        router.refresh();
      }
    } catch (err) {
      logger.error("Update collection error", err);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteCollection = async () => {
    if (!isOwner || isDeleting) return;
    setIsDeleting(true);

    try {
      const res = await deleteCollectionAction({ collectionId: collection.id });
      if (res.success) {
        router.push(`/u/${collection.owner.username}`);
      }
    } catch (err) {
      logger.error("Delete collection error", err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Collection Header Panel */}
      <div className="glass space-y-4 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="bg-accent-soft border-border text-accent-fg inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold">
                <FolderHeart className="h-3.5 w-3.5" />
                <span>Collection</span>
              </span>

              {collection.isPublic ? (
                <span className="border-border bg-surface-2 text-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs">
                  <Globe className="h-3 w-3" />
                  <span>Public</span>
                </span>
              ) : (
                <span className="border-border bg-surface-2 text-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs">
                  <Lock className="h-3 w-3" />
                  <span>Private</span>
                </span>
              )}

              {/* Unlisted Badge */}
              {(isOwner || isAdmin) && isUnlisted && (
                <span className="border-border bg-surface-2 text-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs">
                  <EyeOff className="h-3 w-3" />
                  <span>Unlisted</span>
                </span>
              )}

              {/* Admin Hidden Badge */}
              {isAdminHidden && (
                <span className="border-danger/30 bg-danger/10 text-danger inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold">
                  <EyeOff className="h-3 w-3" />
                  <span>Hidden by Admin</span>
                </span>
              )}

              {/* Featured Badge */}
              {isFeatured && (
                <span className="bg-accent-soft text-accent-fg border-accent-fg/30 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold">
                  <Star className="h-3 w-3 fill-current" />
                  <span>Featured</span>
                </span>
              )}

              <span className="text-muted font-mono text-xs">
                {items.length} {items.length === 1 ? "title" : "titles"}
              </span>
            </div>

            <h1 className="font-heading text-text text-xl font-bold tracking-tight sm:text-2xl">
              {collection.name}
            </h1>

            {collection.description && (
              <p className="text-text-secondary max-w-2xl text-xs leading-relaxed sm:text-sm">
                {collection.description}
              </p>
            )}

            {/* Owner Lockup */}
            <div className="flex items-center gap-2 pt-1">
              <span className="text-muted text-xs">Curated by</span>
              <Link
                href={`/u/${collection.owner.username}`}
                className="group flex items-center gap-1.5 focus:outline-none"
              >
                <UserAvatar
                  username={collection.owner.username}
                  avatarColor={collection.owner.avatarColor}
                  size="sm"
                />
                <span className="text-text group-hover:text-accent-fg font-heading text-xs font-bold">
                  {collection.owner.displayName || collection.owner.username}
                </span>
              </Link>

              {/* Social Proof for Collection */}
              {socialProof && (
                <div className="pt-2">
                  <SocialProofBadge proof={socialProof} />
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons: Like, Share, Edit */}
          <div className="flex flex-wrap items-center gap-2">
            {(() => {
              const formattedLikes = formatCompactCount(likeCount);
              const showLikes = likeCount > 0;
              const fullLikesText = `${likeCount.toLocaleString()} ${likeCount === 1 ? "like" : "likes"}`;
              return (
                <Button
                  type="button"
                  variant={isLiked ? "destructive" : "outline"}
                  size="sm"
                  onClick={handleToggleLike}
                  disabled={isLiking}
                  title={fullLikesText}
                  aria-label={`${isLiked ? "Unlike collection" : "Like collection"}${showLikes ? ` (${fullLikesText})` : ""}`}
                  className={cn(
                    "min-h-[36px] gap-1.5 rounded-full text-xs font-semibold",
                    isLiked && "border-rose bg-rose text-white"
                  )}
                >
                  <Heart
                    className={cn(
                      "h-3.5 w-3.5",
                      isLiked && "fill-current text-white"
                    )}
                  />
                  {showLikes && <span>{formattedLikes}</span>}
                </Button>
              );
            })()}

            {isOwner && (
              <>
                {collection.isPublic && items.length > 0 && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleShareToFeed}
                    disabled={isSharing || shareSuccess}
                    className="shadow-sm"
                  >
                    {isSharing ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : shareSuccess ? (
                      <Check className="mr-1.5 h-3.5 w-3.5" />
                    ) : (
                      <Share2 className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    <span>
                      {shareSuccess
                        ? "Shared to Kanongram!"
                        : "Share to Kanongram"}
                    </span>
                  </Button>
                )}

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowEditDialog(true)}
                  className="bg-surface-2 border-border"
                >
                  <Edit2 className="mr-1.5 h-3.5 w-3.5" />
                  <span>Edit</span>
                </Button>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowDeleteDialog(true)}
                  className="hover:border-danger/40 hover:text-danger bg-surface-2 border-border"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Admin Directory Controls Toolbar */}
        {isAdmin && (
          <div className="border-accent-fg/20 bg-surface-2/60 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="text-accent-fg h-4 w-4" />
              <span className="text-text font-mono text-xs font-bold tracking-wider uppercase">
                Admin Directory Controls
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isAdminActionLoading}
                onClick={handleAdminToggleDirectoryHidden}
                className={cn(
                  "rounded-full text-xs font-semibold",
                  isAdminHidden
                    ? "border-border hover:bg-surface text-text"
                    : "border-danger/30 text-danger hover:bg-danger/10"
                )}
              >
                {isAdminActionLoading ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : isAdminHidden ? (
                  <Eye className="mr-1.5 h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="mr-1.5 h-3.5 w-3.5" />
                )}
                {isAdminHidden
                  ? "Unhide from Directory"
                  : "Hide from Directory"}
              </Button>

              <Button
                type="button"
                variant={isFeatured ? "outline" : "primary"}
                size="sm"
                disabled={isAdminActionLoading}
                onClick={handleAdminToggleFeatured}
                className="rounded-full text-xs font-semibold"
              >
                {isAdminActionLoading ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Star className="mr-1.5 h-3.5 w-3.5" />
                )}
                {isFeatured
                  ? "Unfeature from Directory"
                  : "Feature in Directory"}
              </Button>
            </div>
          </div>
        )}

        {/* Share Notifications */}
        {shareError && (
          <div className="border-danger/30 bg-danger/10 text-danger mt-4 flex items-center gap-2 rounded-xl border p-2.5 text-xs">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{shareError}</span>
          </div>
        )}
      </div>

      {/* Items Grid */}
      <div className="space-y-3">
        <h2 className="font-heading text-text text-sm font-bold tracking-tight">
          Collection Items ({items.length})
        </h2>

        {progress && progress.total > 0 && (
          <div
            data-testid="collection-progress"
            className="glass flex flex-col gap-3 rounded-[var(--radius-card)] border p-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-text text-xs font-semibold">
                You&apos;ve completed {progress.seen} of {progress.total} (
                {progress.percent}%)
              </p>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.percent}
                aria-label={`${progress.percent}% of this collection completed`}
                className="bg-surface-2 h-1.5 w-full overflow-hidden rounded-full"
              >
                <div
                  className="bg-gradient-brand h-full rounded-full"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              aria-pressed={fadeWatched}
              onClick={() => setFadeWatched((v) => !v)}
              disabled={progress.seen === 0}
              className={cn(
                "focus-visible:ring-ring inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50",
                fadeWatched
                  ? "border-primary bg-accent-soft text-accent-fg"
                  : "border-border-strong text-text-secondary hover:text-text"
              )}
            >
              {fadeWatched ? (
                <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
              ) : (
                <Eye aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              Fade completed
            </button>
          </div>
        )}

        {items.length === 0 ? (
          <Card className="border-border bg-surface p-8 text-center">
            <p className="text-muted text-xs">
              This collection is empty. Browse titles and click &ldquo;Add to
              Collection&rdquo; to populate it!
            </p>
            <div className="mt-4">
              <Button asChild variant="primary" size="sm">
                <Link href="/browse">Browse Catalog</Link>
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, idx) => (
              <div
                key={item.id}
                data-seen={seenSet.has(item.titleId) ? "true" : undefined}
                className={cn(
                  "glass hover:border-border/80 group relative flex items-center justify-between gap-3 rounded-[var(--radius-card)] border p-3.5 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs transition-[colors,opacity]",
                  fadeWatched &&
                    seenSet.has(item.titleId) &&
                    "opacity-40 focus-within:opacity-100 hover:opacity-100"
                )}
              >
                <Link
                  href={`/title/${item.title.slug}`}
                  className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2"
                >
                  <TitlePosterFrame
                    id={item.title.id}
                    title={item.title.title}
                    type={item.title.type}
                    year={item.title.year}
                    coverUrl={item.title.coverImageUrl}
                    size="xs"
                    aspectRatio="poster"
                    showTypeBadge={false}
                    showDetails={false}
                    showRating={false}
                    className="h-14 w-10 shrink-0 rounded-lg shadow-xs"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-text group-hover:text-accent-fg truncate text-xs font-semibold">
                      {item.title.title}
                    </div>
                    <div className="text-muted flex items-center gap-2 text-[11px]">
                      <TypeBadge type={item.title.type} size="sm" />
                      {item.title.year && (
                        <span className="font-mono">{item.title.year}</span>
                      )}
                      {progress && seenSet.has(item.titleId) && (
                        <span className="text-success inline-flex items-center gap-0.5 font-semibold">
                          <CheckCircle2
                            aria-hidden="true"
                            className="h-3 w-3"
                          />
                          Completed
                        </span>
                      )}
                    </div>
                  </div>
                </Link>

                {/* Owner Item Reordering / Remove Controls */}
                {isOwner && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveItem(idx, "up")}
                      disabled={idx === 0}
                      className={cn(
                        "text-muted hover:text-text rounded-md p-1 transition-colors",
                        idx === 0 && "cursor-not-allowed opacity-30"
                      )}
                      aria-label="Move title up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveItem(idx, "down")}
                      disabled={idx === items.length - 1}
                      className={cn(
                        "text-muted hover:text-text rounded-md p-1 transition-colors",
                        idx === items.length - 1 &&
                          "cursor-not-allowed opacity-30"
                      )}
                      aria-label="Move title down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.titleId)}
                      disabled={removingId === item.titleId}
                      className="text-muted hover:text-danger rounded-md p-1 transition-colors"
                      aria-label="Remove title from collection"
                    >
                      {removingId === item.titleId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Collection Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="border-border bg-surface max-w-md p-5">
          <DialogHeader className="border-border border-b pb-3 text-left">
            <DialogTitle className="font-heading text-text text-base font-bold">
              Edit Collection
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-col-name"
                className="text-text block text-xs font-semibold"
              >
                Collection Name
              </label>
              <Input
                id="edit-col-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={60}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-col-desc"
                className="text-text block text-xs font-semibold"
              >
                Description
              </label>
              <Textarea
                id="edit-col-desc"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={3}
                maxLength={300}
              />
            </div>

            <div className="border-border/60 bg-surface-2/40 flex items-center justify-between rounded-xl border p-3">
              <div className="flex items-center gap-2">
                {editPublic ? (
                  <Globe className="text-accent-fg h-4 w-4" />
                ) : (
                  <Lock className="text-muted h-4 w-4" />
                )}
                <span className="text-text text-xs font-semibold">
                  {editPublic ? "Public Collection" : "Private Collection"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditPublic(!editPublic)}
                className="text-accent-fg font-mono text-xs font-semibold hover:opacity-80"
              >
                {editPublic ? "Make Private" : "Make Public"}
              </button>
            </div>

            {/* Unlist from Directory Toggle */}
            <div className="border-border/60 bg-surface-2/40 flex items-center justify-between rounded-xl border p-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <EyeOff className="text-muted h-4 w-4" />
                  <span className="text-text text-xs font-semibold">
                    Unlist from Directory
                  </span>
                </div>
                <p className="text-muted text-[11px]">
                  Hide from public directory. Stays accessible via link and
                  profile.
                </p>
              </div>
              <button
                type="button"
                disabled={isTogglingUnlisted}
                onClick={handleToggleUnlisted}
                className={cn(
                  "font-mono text-xs font-semibold transition-colors",
                  isUnlisted
                    ? "text-accent-fg hover:opacity-80"
                    : "text-muted hover:text-text"
                )}
              >
                {isTogglingUnlisted
                  ? "Updating..."
                  : isUnlisted
                    ? "Unlisted"
                    : "List in Directory"}
              </button>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowEditDialog(false)}
                disabled={isSavingEdit}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSavingEdit || !editName.trim()}
              >
                {isSavingEdit ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="border-border bg-surface max-w-sm p-5">
          <DialogHeader className="border-border border-b pb-3 text-left">
            <DialogTitle className="font-heading text-danger text-base font-bold">
              Delete Collection
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 pt-2 text-xs">
            <p className="text-text">
              Are you sure you want to delete &ldquo;{collection.name}&rdquo;?
            </p>
            <p className="text-muted">
              This action cannot be undone. Titles inside the collection will
              remain untouched in the catalog.
            </p>
          </div>

          <DialogFooter className="gap-2 pt-4">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowDeleteDialog(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={handleDeleteCollection}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Collection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Collection Discussion / Comments Section */}
      <div className="border-border/60 mt-8 border-t pt-6">
        <CommentsSection
          targetType="collection"
          targetId={collection.id}
          targetOwnerId={collection.userId}
          initialCommentCount={collection.commentCount ?? 0}
          commentsDisabled={collection.commentsDisabled}
          commentsAdminLocked={collection.commentsAdminLocked}
          currentUser={currentUser}
        />
      </div>
    </div>
  );
}
