"use client";

import type { ProfileVerdictItem } from "@/features/profile/queries";
import { PosterTile } from "@/components/platform/poster-tile";
import type { ProfileTab } from "@/features/profile/profile-tab";
import * as React from "react";
import { TrustedCriticBadge } from "@/components/platform/trusted-critic-badge";
import { LevelChip } from "@/components/economy/level-chip";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserProfile } from "@/lib/types";
import { UserAvatar } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ReviewCard } from "@/components/ui/review-card";
import { TypeBadge, VerdictBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Card } from "@/components/ui/card";
import {
  VERDICT_CONFIG,
  VERDICT_LEVELS_BEST_FIRST,
} from "@/lib/verdict-config";
import { toggleReviewLikeAction } from "@/features/reviews/actions";
import { FollowButton } from "@/components/profile/follow-button";
import { FollowListDialog } from "@/components/profile/follow-list-dialog";
import { FollowRequestsDialog } from "@/components/profile/follow-requests-dialog";
import { CreateCollectionDialog } from "@/components/collections/create-collection-dialog";
import { useToast } from "@/components/ui/toast";
import { cn, formatCompactCount } from "@/lib/utils";
import {
  FollowUserItem,
  PendingFollowRequest,
} from "@/features/follows/queries";
import { CollectionSummary } from "@/features/collections/queries";
import { blockUserAction, unblockUserAction } from "@/features/chats/actions";
import {
  Calendar,
  Tv,
  BookOpen,
  Sparkles,
  BookText,
  MessageSquare,
  Bookmark,
  Settings,
  UserCheck,
  FolderHeart,
  FolderPlus,
  Lock,
  Globe,
  MessageCircle,
  Ban,
  Loader2,
  Flag,
  AlertOctagon,
  ChevronRight,
  Gavel,
} from "lucide-react";
import { ReportDialog } from "@/components/reports/report-dialog";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { BadgeIcon } from "@/components/badges/badge-icon";
import type { UserBadgeView } from "@/features/badges/queries";
import { logger } from "@/lib/logger";
import { useRequireAuth } from "@/hooks/use-require-auth";

export interface ProfileClientViewProps {
  profile: UserProfile;
  isOwner?: boolean;
  isPrivateRestricted?: boolean;
  isBlockedRestricted?: boolean;
  isSuspendedRestricted?: boolean;
  featuredBadges?: UserBadgeView[];
  currentUserId?: string | null;
  followCounts: { followersCount: number; followingCount: number };
  initialIsFollowing: boolean;
  initialIsPending: boolean;
  initialIsBlockedByMe?: boolean;
  initialIsBlockedByThem?: boolean;
  followersList: FollowUserItem[];
  followingList: FollowUserItem[];
  pendingRequests: PendingFollowRequest[];
  collections: CollectionSummary[];
  tasteMatchPercent?: number | null;
  isTasteTwin?: boolean;
  /** Server-rendered platform v2 row (verdict breakdown, Right now, level). */
  highlights?: React.ReactNode;
  /** Admin-granted Trusted critic label. */
  isTrustedCritic?: boolean;
  /** Level, aura and equipped cosmetics; null when the economy is off. */
  economy?: {
    level: number;
    aura: number;
    frameClassName: string | null;
    bannerClassName: string | null;
  } | null;
  /** Tab to open first, from ?tab= (library, reviews, verdicts or collections). */
  initialTab?: ProfileTab;
  /** Verdicts tab rows; null hides the tab (switch off or not visible). */
  verdicts?: ProfileVerdictItem[] | null;
}

export function ProfileClientView({
  profile,
  isOwner = false,
  isPrivateRestricted = false,
  isBlockedRestricted = false,
  isSuspendedRestricted = false,
  featuredBadges = [],
  currentUserId,
  followCounts,
  initialIsFollowing,
  initialIsPending,
  initialIsBlockedByMe = false,
  followersList,
  followingList,
  pendingRequests,
  collections,
  tasteMatchPercent = null,
  isTasteTwin = false,
  highlights,
  isTrustedCritic = false,
  economy = null,
  initialTab = "library",
  verdicts = null,
}: ProfileClientViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [selectedVerdictFilter, setSelectedVerdictFilter] =
    React.useState<string>("all");
  const [isBlocked, setIsBlocked] = React.useState(initialIsBlockedByMe);
  const [isBlockPending, setIsBlockPending] = React.useState(false);
  const [renderTime] = React.useState(() => Date.now());

  // Dialog States
  const [showFollowers, setShowFollowers] = React.useState(false);
  const [showFollowing, setShowFollowing] = React.useState(false);
  const [showRequests, setShowRequests] = React.useState(false);
  const [showCreateCollection, setShowCreateCollection] = React.useState(false);
  const [showReport, setShowReport] = React.useState(false);

  // Filtered reviews
  const filteredReviews = React.useMemo(() => {
    if (selectedVerdictFilter === "all") return profile.recentReviews;
    const lvl = parseInt(selectedVerdictFilter, 10);
    return profile.recentReviews.filter((r) => r.verdict === lvl);
  }, [profile.recentReviews, selectedVerdictFilter]);

  // Filtered library
  const filteredLibrary = React.useMemo(() => {
    if (selectedVerdictFilter === "all") return profile.libraryItems;
    const lvl = parseInt(selectedVerdictFilter, 10);
    return profile.libraryItems.filter((item) => item.userVerdict === lvl);
  }, [profile.libraryItems, selectedVerdictFilter]);

  const verdictFilterOptions = [
    { value: "all", label: "All" },
    // Best to worst, like the breakdown above it.
    ...VERDICT_LEVELS_BEST_FIRST.map((lvl) => ({
      value: String(lvl),
      label: VERDICT_CONFIG[lvl].label,
      count: profile.verdictCounts[lvl],
    })),
  ];

  const handleToggleLike = async (reviewId: string) => {
    return new Promise<void>((resolve, reject) => {
      requireAuth(async () => {
        if (isOwner) {
          toast({
            title: "Action Not Allowed",
            description: "You cannot like your own post.",
            type: "danger",
          });
          return;
        }

        try {
          const res = await toggleReviewLikeAction({ reviewId });
          if (!res.success) {
            throw new Error(res.error || "Failed to toggle like");
          }
          resolve();
        } catch (err) {
          logger.error("[username]/profile-client", err);
          reject(err);
        }
      }, `/u/${profile.username}`);
    });
  };

  const handleBlockToggle = async () => {
    if (!currentUserId || isBlockPending) return;
    setIsBlockPending(true);
    try {
      if (isBlocked) {
        const res = await unblockUserAction({ userId: profile.id });
        if (res.success) {
          setIsBlocked(false);
          toast({ title: `Unblocked @${profile.username}`, type: "success" });
          router.refresh();
        } else {
          toast({
            title: res.error || "Failed to unblock user",
            type: "danger",
          });
        }
      } else {
        const res = await blockUserAction({ userId: profile.id });
        if (res.success) {
          setIsBlocked(true);
          toast({ title: `Blocked @${profile.username}`, type: "success" });
          router.refresh();
        } else {
          toast({
            title: res.error || "Failed to block user",
            type: "danger",
          });
        }
      }
    } catch {
      toast({ title: "An unexpected error occurred", type: "danger" });
    } finally {
      setIsBlockPending(false);
    }
  };

  if (isSuspendedRestricted) {
    return (
      <div className="animate-fade-up flex min-h-[60vh] w-full flex-1 items-center justify-center p-4">
        <Card className="border-border bg-surface-2 w-full max-w-lg rounded-[var(--radius-card)] p-8 text-center shadow-md">
          <div className="bg-danger/10 text-danger mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
            <AlertOctagon className="h-8 w-8" />
          </div>
          <h1 className="font-heading text-text text-2xl font-bold sm:text-3xl">
            This account is suspended
          </h1>
          <p className="text-muted mt-1 font-mono text-xs">
            @{profile.username}
          </p>
          <p className="text-muted mt-4 text-xs leading-relaxed">
            This account has been suspended for violating platform rules.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-fade-up w-full flex-1 pb-16">
      {/* Profile Header Banner */}
      <section className="border-border bg-surface/50 relative overflow-hidden border-b px-4 py-8 sm:px-6">
        {economy?.bannerClassName && (
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-0",
              economy.bannerClassName
            )}
          />
        )}
        <div className="relative mx-auto max-w-7xl">
          <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
            <UserAvatar
              username={profile.username}
              avatarColor={profile.color}
              size="xl"
              className={cn(
                "shadow-xl",
                economy?.frameClassName ?? "ring-border ring-2"
              )}
            />

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center justify-center gap-2 sm:justify-start">
                    <h1 className="font-heading text-text text-2xl font-black sm:text-3xl">
                      {profile.displayName}
                    </h1>
                    {isTrustedCritic && !profile.isSuspended && (
                      <TrustedCriticBadge size="md" />
                    )}
                    {profile.isPrivate && (
                      <span className="bg-surface-2 border-border text-muted flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px]">
                        <Lock className="h-2.5 w-2.5" />
                        <span>Private</span>
                      </span>
                    )}
                    {profile.isSuspended && (
                      <span className="border-danger/40 bg-danger/10 text-danger flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold">
                        <AlertOctagon className="h-3 w-3" />
                        <span>Account suspended</span>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <span className="text-muted font-mono text-xs">
                      @{profile.username}
                    </span>
                    {economy && (
                      <LevelChip level={economy.level} aura={economy.aura} />
                    )}
                    {typeof tasteMatchPercent === "number" && (
                      <Link
                        href={`/taste/compare/${profile.username}`}
                        className="bg-primary/10 border-primary/30 text-accent-fg hover:bg-primary/20 hover:border-primary/50 focus-visible:ring-ring inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2"
                      >
                        <span>{tasteMatchPercent}% taste match</span>
                        {isTasteTwin && (
                          <span className="bg-primary text-primary-foreground rounded-full px-1.5 py-0.5 text-[10px] font-bold tracking-wide">
                            Taste twin
                          </span>
                        )}
                      </Link>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-end">
                  {/* Message Button (for non-owners) */}
                  {!isOwner &&
                    currentUserId &&
                    !isBlocked &&
                    !isBlockedRestricted && (
                      <Button
                        asChild
                        variant="secondary"
                        size="sm"
                        className="gap-1.5"
                      >
                        <Link
                          href={`/kanongram?tab=chats&target=${profile.id}`}
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Message</span>
                        </Link>
                      </Button>
                    )}

                  {/* Follow Button (for non-owners) */}
                  {!isOwner && !isBlocked && !isBlockedRestricted && (
                    <FollowButton
                      targetUserId={profile.id}
                      targetUsername={profile.username}
                      isTargetPrivate={profile.isPrivate ?? false}
                      initialIsFollowing={initialIsFollowing}
                      initialIsPending={initialIsPending}
                      currentUserId={currentUserId}
                      size="sm"
                    />
                  )}

                  {/* Block / Unblock Button (for non-owners) */}
                  {!isOwner &&
                    currentUserId &&
                    (isBlockedRestricted ? (
                      isBlocked ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleBlockToggle}
                          disabled={isBlockPending}
                          className="border-border hover:bg-surface text-text gap-1.5 text-xs"
                          title="Unblock user"
                        >
                          {isBlockPending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Ban className="text-danger h-3.5 w-3.5" />
                          )}
                          <span>Unblock</span>
                        </Button>
                      ) : null
                    ) : (
                      <Button
                        variant={isBlocked ? "primary" : "ghost"}
                        size="sm"
                        onClick={handleBlockToggle}
                        disabled={isBlockPending}
                        className={cn(
                          "gap-1.5 text-xs",
                          isBlocked
                            ? "bg-danger-fill hover:bg-danger-fill/90 text-white"
                            : "text-muted hover:text-danger hover:bg-danger/10"
                        )}
                        title={isBlocked ? "Unblock user" : "Block user"}
                      >
                        {isBlockPending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Ban className="h-3.5 w-3.5" />
                        )}
                        <span>{isBlocked ? "Blocked" : "Block"}</span>
                      </Button>
                    ))}

                  {/* Report Button (for non-owners) */}
                  {!isOwner && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => requireAuth(() => setShowReport(true))}
                      className="text-muted hover:text-danger hover:bg-danger/10 gap-1.5 text-xs"
                      title="Report user"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span>Report</span>
                    </Button>
                  )}

                  {!isOwner && currentUserId && (
                    <ReportDialog
                      isOpen={showReport}
                      onOpenChange={setShowReport}
                      targetType="user"
                      targetId={profile.id}
                      targetLabel={`@${profile.username}`}
                    />
                  )}

                  {/* Pending Requests Button (for private profile owners) */}
                  {isOwner &&
                    profile.isPrivate &&
                    pendingRequests.length > 0 && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setShowRequests(true)}
                        className="border-amber/40 text-amber bg-amber/10 hover:bg-amber/20 gap-1.5 font-semibold"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Requests ({pendingRequests.length})</span>
                      </Button>
                    )}

                  {isOwner && (
                    <Link href="/card">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        data-testid="profile-taste-card-link"
                      >
                        <Sparkles className="text-accent-fg h-3.5 w-3.5" />
                        <span>My Taste Card</span>
                      </Button>
                    </Link>
                  )}

                  {isOwner && (
                    <Link href="/settings">
                      <Button variant="secondary" size="sm" className="gap-1.5">
                        <Settings className="h-3.5 w-3.5" />
                        <span>Settings</span>
                      </Button>
                    </Link>
                  )}
                </div>
              </div>

              {profile.bio && !isBlockedRestricted && (
                <p className="text-text-secondary max-w-xl text-xs sm:text-sm">
                  {profile.bio}
                </p>
              )}

              {/* Social Counts & Join Date */}
              <div className="flex flex-wrap items-center justify-center gap-4 pt-1 sm:justify-start">
                {isBlockedRestricted ? (
                  <>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-muted font-mono font-bold">-</span>
                      <span className="text-muted">Followers</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-muted font-mono font-bold">-</span>
                      <span className="text-muted">Following</span>
                    </div>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowFollowers(true)}
                      title={`${followCounts.followersCount.toLocaleString()} followers`}
                      aria-label={`${followCounts.followersCount.toLocaleString()} followers`}
                      className="group flex cursor-pointer items-center gap-1.5 text-xs transition-colors"
                    >
                      <span className="text-text group-hover:text-accent-fg font-mono font-bold">
                        {formatCompactCount(followCounts.followersCount)}
                      </span>
                      <span className="text-muted group-hover:text-text">
                        Followers
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowFollowing(true)}
                      title={`${followCounts.followingCount.toLocaleString()} following`}
                      aria-label={`${followCounts.followingCount.toLocaleString()} following`}
                      className="group flex cursor-pointer items-center gap-1.5 text-xs transition-colors"
                    >
                      <span className="text-text group-hover:text-accent-fg font-mono font-bold">
                        {formatCompactCount(followCounts.followingCount)}
                      </span>
                      <span className="text-muted group-hover:text-text">
                        Following
                      </span>
                    </button>
                  </>
                )}

                <div className="text-muted inline-flex items-center gap-1.5 font-mono text-xs">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{profile.joinedDate}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Featured Badges Showcase */}
          {!isPrivateRestricted &&
            !isBlockedRestricted &&
            !isSuspendedRestricted &&
            featuredBadges &&
            featuredBadges.length > 0 && (
              <div
                data-testid="featured-badges-showcase"
                className="border-border mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {featuredBadges.slice(0, 3).map((badge) => {
                    const isNew =
                      isOwner &&
                      badge.earnedAt &&
                      renderTime - new Date(badge.earnedAt).getTime() <
                        7 * 24 * 60 * 60 * 1000;

                    return (
                      <div
                        key={badge.key}
                        className="bg-surface-2 border-border/80 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
                        title={badge.description}
                      >
                        <BadgeIcon
                          name={badge.icon}
                          className="text-accent-fg h-3.5 w-3.5 shrink-0"
                        />
                        <span className="text-text font-medium">
                          {badge.name}
                        </span>
                        {isNew && (
                          <span
                            data-testid="new-badge-tag"
                            className="bg-primary/20 text-accent-fg rounded px-1 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase"
                          >
                            New
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {isOwner && (
                  <Link
                    href="/badges"
                    className="text-muted hover:text-accent-fg flex items-center gap-1 font-mono text-xs transition-colors"
                  >
                    <span>Manage badges</span>
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            )}

          {/* Stats Bar (Shown only if not restricted) */}
          {!isPrivateRestricted && !isBlockedRestricted && (
            <div className="border-border mt-6 grid grid-cols-2 gap-2.5 border-t pt-6 sm:grid-cols-4">
              <div className="border-border bg-surface flex items-center gap-3 rounded-2xl border p-3.5 shadow-xs">
                <div className="bg-accent-soft border-border text-accent-fg flex h-8 w-8 items-center justify-center rounded-xl border">
                  <Tv className="h-4 w-4" />
                </div>
                <div>
                  <div
                    className="text-text font-mono text-base font-bold"
                    title={profile.stats.animeWatched.toLocaleString()}
                  >
                    {formatCompactCount(profile.stats.animeWatched)}
                  </div>
                  <div className="text-muted font-mono text-[10px] uppercase">
                    Anime completed
                  </div>
                </div>
              </div>

              <div className="border-border bg-surface flex items-center gap-3 rounded-2xl border p-3.5 shadow-xs">
                <div className="bg-surface-2 border-border text-text-secondary flex h-8 w-8 items-center justify-center rounded-xl border">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div>
                  <div
                    className="text-text font-mono text-base font-bold"
                    title={profile.stats.mangaRead.toLocaleString()}
                  >
                    {formatCompactCount(profile.stats.mangaRead)}
                  </div>
                  <div className="text-muted font-mono text-[10px] uppercase">
                    Manga completed
                  </div>
                </div>
              </div>

              <div className="border-border bg-surface flex items-center gap-3 rounded-2xl border p-3.5 shadow-xs">
                <div className="bg-surface-2 border-border text-text-secondary flex h-8 w-8 items-center justify-center rounded-xl border">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <div
                    className="text-text font-mono text-base font-bold"
                    title={profile.stats.manhwaRead.toLocaleString()}
                  >
                    {formatCompactCount(profile.stats.manhwaRead)}
                  </div>
                  <div className="text-muted font-mono text-[10px] uppercase">
                    Manhwa completed
                  </div>
                </div>
              </div>

              <div className="border-border bg-surface flex items-center gap-3 rounded-2xl border p-3.5 shadow-xs">
                <div className="bg-surface-2 border-border text-text-secondary flex h-8 w-8 items-center justify-center rounded-xl border">
                  <BookText className="h-4 w-4" />
                </div>
                <div>
                  <div
                    className="text-text font-mono text-base font-bold"
                    title={(profile.stats.novelCompleted ?? 0).toLocaleString()}
                  >
                    {formatCompactCount(profile.stats.novelCompleted ?? 0)}
                  </div>
                  <div className="text-muted font-mono text-[10px] uppercase">
                    Novels completed
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {!isPrivateRestricted && !isBlockedRestricted && highlights}

      {/* Blocked or Private Profile Gate */}
      {isBlockedRestricted ? (
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <div className="bg-surface-2 border-border mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border">
            <Lock className="text-muted h-6 w-6" />
          </div>
          <h2 className="font-heading text-text mt-4 text-lg font-bold">
            This profile isn&apos;t available
          </h2>
          <p className="text-text-secondary mt-1 text-xs leading-relaxed">
            This user&apos;s profile is not available.
          </p>
        </div>
      ) : isPrivateRestricted ? (
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <div className="bg-surface-2 border-border mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border">
            <Lock className="text-muted h-6 w-6" />
          </div>
          <h2 className="font-heading text-text mt-4 text-lg font-bold">
            This Profile is Private
          </h2>
          <p className="text-text-secondary mt-1 text-xs leading-relaxed">
            Follow @{profile.username} to view their ratings, reviews, and
            curated collections.
          </p>
          <div className="mt-6 flex justify-center">
            <FollowButton
              targetUserId={profile.id}
              targetUsername={profile.username}
              isTargetPrivate={profile.isPrivate ?? false}
              initialIsFollowing={initialIsFollowing}
              initialIsPending={initialIsPending}
              currentUserId={currentUserId}
              size="default"
            />
          </div>
        </div>
      ) : (
        /* Main Tabs Section */
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <Tabs defaultValue={initialTab} className="space-y-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <TabsList className="h-10 max-w-full scrollbar-none justify-start overflow-x-auto overflow-y-hidden">
                <TabsTrigger value="library" className="gap-2 px-4">
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>Library ({profile.libraryItems.length})</span>
                </TabsTrigger>
                <TabsTrigger value="reviews" className="gap-2 px-4">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Reviews ({profile.recentReviews.length})</span>
                </TabsTrigger>
                {verdicts && (
                  <TabsTrigger value="verdicts" className="gap-2 px-4">
                    <Gavel className="h-3.5 w-3.5" />
                    <span>Verdicts ({verdicts.length})</span>
                  </TabsTrigger>
                )}
                <TabsTrigger value="collections" className="gap-2 px-4">
                  <FolderHeart className="h-3.5 w-3.5" />
                  <span>Collections ({collections.length})</span>
                </TabsTrigger>
              </TabsList>

              {/* Verdict Filter (Only relevant for library & reviews) */}
              <div className="flex max-w-full min-w-0 items-center gap-2">
                <span className="text-muted hidden text-xs md:inline">
                  Filter:
                </span>
                <SegmentedControl
                  options={verdictFilterOptions}
                  value={selectedVerdictFilter}
                  onChange={setSelectedVerdictFilter}
                  size="sm"
                />
              </div>
            </div>

            {/* Library Tab Content */}
            <TabsContent value="library" className="space-y-4">
              {filteredLibrary.length === 0 ? (
                <div className="border-border bg-surface text-muted rounded-2xl border border-dashed p-12 text-center text-xs">
                  No titles in library match this verdict filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredLibrary.map((item) => (
                    <div
                      key={item.title.id}
                      className="glass hover:border-border/80 group flex items-start gap-3.5 rounded-[var(--radius-card)] border p-3.5 shadow-[inset_0_1px_0_var(--glass-highlight)] transition-colors"
                    >
                      <Link
                        href={`/title/${item.title.slug}`}
                        className="shrink-0 focus:outline-none"
                      >
                        <GeneratedCover
                          id={item.title.id}
                          title={item.title.title}
                          type={item.title.type}
                          year={item.title.year}
                          coverUrl={item.title.coverImageUrl}
                          size="xs"
                          aspectRatio="poster"
                          showTypeBadge={false}
                          showDetails={false}
                          className="h-20 w-14 rounded-xl shadow-xs"
                        />
                      </Link>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <TypeBadge type={item.title.type} size="sm" />
                          {item.userVerdict && (
                            <VerdictBadge
                              verdict={item.userVerdict}
                              short
                              className="px-1.5 py-0 text-[10px]"
                            />
                          )}
                        </div>

                        <Link
                          href={`/title/${item.title.slug}`}
                          className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold transition-colors"
                        >
                          {item.title.title}
                        </Link>

                        <div className="text-muted border-border/40 flex items-center justify-between border-t pt-1 font-mono text-[11px]">
                          <span className="capitalize">
                            {item.status.replace("_", " ")}
                          </span>
                          <span>{item.progress}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Reviews Tab Content */}
            <TabsContent value="reviews" className="space-y-4">
              {filteredReviews.length === 0 ? (
                <div className="border-border bg-surface text-muted rounded-2xl border border-dashed p-12 text-center text-xs">
                  No reviews match this verdict filter.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredReviews.map((rev) => (
                    <ReviewCard
                      key={rev.id}
                      review={rev}
                      showTitleLink
                      isOwner={isOwner}
                      currentUser={
                        currentUserId
                          ? {
                              id: currentUserId,
                              username: isOwner ? profile.username : "",
                              displayName: isOwner ? profile.displayName : null,
                              avatarColor: isOwner ? profile.color : null,
                            }
                          : null
                      }
                      onToggleLike={handleToggleLike}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            {verdicts && (
              <TabsContent value="verdicts" className="space-y-4">
                <span className="text-muted text-xs">
                  Every title {isOwner ? "you've" : `@${profile.username} has`}{" "}
                  rated, newest first
                  {verdicts.length >= 60 ? " (latest 60)" : ""}.
                </span>
                {verdicts.length === 0 ? (
                  <Card className="border-border bg-surface p-12 text-center">
                    <p className="text-muted text-xs">No verdicts yet.</p>
                  </Card>
                ) : (
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {verdicts.map((v) => (
                      <li key={v.title.id}>
                        <PosterTile
                          title={v.title}
                          badge={
                            <VerdictBadge verdict={v.verdict} short size="sm" />
                          }
                          caption={v.hasReview ? "Reviewed" : undefined}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>
            )}

            {/* Collections Tab Content */}
            <TabsContent value="collections" className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-muted text-xs">
                  {isOwner
                    ? "Your public & private collections"
                    : `Public collections curated by @${profile.username}`}
                </span>
                {isOwner && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setShowCreateCollection(true)}
                  >
                    <FolderPlus className="mr-1.5 h-3.5 w-3.5" />
                    <span>New Collection</span>
                  </Button>
                )}
              </div>

              {collections.length === 0 ? (
                <Card className="border-border bg-surface p-12 text-center">
                  <FolderHeart className="text-muted/60 mx-auto mb-3 h-8 w-8" />
                  <h3 className="font-heading text-text text-sm font-bold">
                    No Collections Yet
                  </h3>
                  <p className="text-muted mx-auto mt-1 max-w-sm text-xs">
                    {isOwner
                      ? "Create custom collections to group your favorite series, seasonal watches, or themes."
                      : `@${profile.username} hasn't published any public collections.`}
                  </p>
                  {isOwner && (
                    <div className="mt-4">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setShowCreateCollection(true)}
                      >
                        <FolderPlus className="mr-1.5 h-3.5 w-3.5" />
                        <span>Create First Collection</span>
                      </Button>
                    </div>
                  )}
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {collections.map((col) => (
                    <Link
                      key={col.id}
                      href={`/collections/${col.id}`}
                      className="glass hover:border-border/80 group flex flex-col justify-between rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <FolderHeart className="text-accent-fg h-4 w-4 shrink-0" />
                            <h4 className="text-text group-hover:text-accent-fg truncate text-sm font-bold transition-colors">
                              {col.name}
                            </h4>
                          </div>
                          {col.isPublic ? (
                            <Globe className="text-muted h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Lock className="text-muted h-3.5 w-3.5 shrink-0" />
                          )}
                        </div>

                        {col.description && (
                          <p className="text-text-secondary line-clamp-2 text-xs">
                            {col.description}
                          </p>
                        )}
                      </div>

                      <div className="border-border/50 text-muted mt-4 flex items-center justify-between border-t pt-2 font-mono text-[11px]">
                        <span>
                          {col.itemCount}{" "}
                          {col.itemCount === 1 ? "title" : "titles"}
                        </span>
                        <span className="text-accent-fg group-hover:underline">
                          View →
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* Follow / Requests Dialogs */}
      <FollowListDialog
        open={showFollowers}
        onOpenChange={setShowFollowers}
        title="Followers"
        users={followersList}
        emptyMessage={`@${profile.username} has no followers yet.`}
      />

      <FollowListDialog
        open={showFollowing}
        onOpenChange={setShowFollowing}
        title="Following"
        users={followingList}
        emptyMessage={`@${profile.username} is not following anyone yet.`}
      />

      {isOwner && (
        <>
          <FollowRequestsDialog
            open={showRequests}
            onOpenChange={setShowRequests}
            requests={pendingRequests}
          />
          <CreateCollectionDialog
            open={showCreateCollection}
            onOpenChange={setShowCreateCollection}
          />
        </>
      )}
    </div>
  );
}
