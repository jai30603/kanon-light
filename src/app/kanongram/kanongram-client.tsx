"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FeedPost, FeedResult } from "@/features/feed/queries";
import { loadMoreFeedAction } from "@/features/feed/actions";
import { ReviewPostCard } from "@/components/feed/review-post-card";
import { CollectionPostCard } from "@/components/feed/collection-post-card";
import { BadgePostCard } from "@/components/feed/badge-post-card";
import { VerdictSharePostCard } from "@/components/feed/verdict-share-post-card";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { CreateGroupDialog } from "@/components/groups/create-group-dialog";
import { GroupSummary, PaginatedResult } from "@/features/groups/queries";
import { joinGroupAction } from "@/features/groups/actions";
import {
  Rss,
  MessageSquare,
  FolderHeart,
  Loader2,
  Compass,
  ArrowRight,
  Users,
  Search,
  Lock,
  MessageCircle,
  UsersRound,
  Sparkles,
  Plus,
  Check,
  Clock,
  Globe,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface KanongramUserItem {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarColor: string;
  isPrivate: boolean;
  followerCount: number;
}

export interface KanongramClientProps {
  initialData: FeedResult;
  initialMyGroups?: GroupSummary[];
  initialPublicGroups?: PaginatedResult<GroupSummary>;
  currentUserId?: string | null;
}

export function KanongramClient({
  initialData,
  initialMyGroups = [],
  initialPublicGroups = { items: [], nextCursor: null, hasMore: false },
  currentUserId,
}: KanongramClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<
    "community" | "people" | "groups"
  >("community");

  // Feed State
  const [posts, setPosts] = React.useState<FeedPost[]>(initialData.posts);
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialData.nextCursor
  );
  const [hasMore, setHasMore] = React.useState(initialData.hasMore);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [feedFilter, setFeedFilter] = React.useState<
    "all" | "review" | "collection"
  >("all");

  // People Search State
  const [peopleQuery, setPeopleQuery] = React.useState("");
  const [peopleResults, setPeopleResults] = React.useState<KanongramUserItem[]>(
    []
  );
  const [isSearchingPeople, setIsSearchingPeople] = React.useState(false);
  const [hasSearchedPeople, setHasSearchedPeople] = React.useState(false);

  // Groups State
  const [myGroups] = React.useState<GroupSummary[]>(initialMyGroups);
  const [publicGroups, setPublicGroups] = React.useState<GroupSummary[]>(
    initialPublicGroups.items
  );
  const [groupsNextCursor, setGroupsNextCursor] = React.useState<string | null>(
    initialPublicGroups.nextCursor
  );
  const [groupsHasMore, setGroupsHasMore] = React.useState(
    initialPublicGroups.hasMore
  );
  const [groupsQuery, setGroupsQuery] = React.useState("");
  const [isSearchingGroups, setIsSearchingGroups] = React.useState(false);
  const [isLoadingMoreGroups, setIsLoadingMoreGroups] = React.useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = React.useState(false);
  const [joiningGroupId, setJoiningGroupId] = React.useState<string | null>(
    null
  );

  const handlePeopleInputChange = (val: string) => {
    setPeopleQuery(val);
    if (val.trim().length < 2) {
      setPeopleResults([]);
      setIsSearchingPeople(false);
      setHasSearchedPeople(false);
    } else {
      setIsSearchingPeople(true);
      setHasSearchedPeople(true);
    }
  };

  // Debounced search for people
  React.useEffect(() => {
    const trimmed = peopleQuery.trim();
    if (trimmed.length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search/users?q=${encodeURIComponent(trimmed)}&limit=20`
        );
        if (!res.ok) {
          throw new Error(`User search failed: ${res.status}`);
        }
        const data: KanongramUserItem[] = await res.json();
        setPeopleResults(data);
      } catch (err) {
        console.error("People search error:", err);
        setPeopleResults([]);
      } finally {
        setIsSearchingPeople(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [peopleQuery]);

  // Debounced search for groups
  React.useEffect(() => {
    const trimmed = groupsQuery.trim();

    const timer = setTimeout(async () => {
      setIsSearchingGroups(true);
      try {
        const url = trimmed
          ? `/api/groups/browse?q=${encodeURIComponent(trimmed)}&limit=12`
          : `/api/groups/browse?limit=12`;
        const res = await fetch(url);
        if (res.ok) {
          const data: PaginatedResult<GroupSummary> = await res.json();
          setPublicGroups(data.items);
          setGroupsNextCursor(data.nextCursor);
          setGroupsHasMore(data.hasMore);
        }
      } catch (err) {
        console.error("Group search error:", err);
      } finally {
        setIsSearchingGroups(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [groupsQuery]);

  const handleLoadMoreGroups = async () => {
    if (!groupsNextCursor || isLoadingMoreGroups) return;
    setIsLoadingMoreGroups(true);
    try {
      const url = groupsQuery.trim()
        ? `/api/groups/browse?q=${encodeURIComponent(groupsQuery.trim())}&cursor=${encodeURIComponent(groupsNextCursor)}&limit=12`
        : `/api/groups/browse?cursor=${encodeURIComponent(groupsNextCursor)}&limit=12`;
      const res = await fetch(url);
      if (res.ok) {
        const data: PaginatedResult<GroupSummary> = await res.json();
        setPublicGroups((prev) => [...prev, ...data.items]);
        setGroupsNextCursor(data.nextCursor);
        setGroupsHasMore(data.hasMore);
      }
    } catch (err) {
      console.error("Load more groups error:", err);
    } finally {
      setIsLoadingMoreGroups(false);
    }
  };

  const handleJoinGroup = async (group: GroupSummary) => {
    if (!currentUserId) {
      router.push(`/login?next=${encodeURIComponent(`/groups/${group.slug}`)}`);
      return;
    }
    setJoiningGroupId(group.id);
    try {
      const res = await joinGroupAction({ groupId: group.id });
      if (res.success && res.data) {
        setPublicGroups((prev) =>
          prev.map((g) =>
            g.id === group.id
              ? {
                  ...g,
                  memberCount:
                    res.data?.status === "accepted" && !g.viewerMembership
                      ? g.memberCount + 1
                      : g.memberCount,
                  viewerMembership: {
                    role: res.data?.role || "member",
                    status: res.data?.status || "accepted",
                  },
                }
              : g
          )
        );
      }
    } catch (err) {
      console.error("Join group error:", err);
    } finally {
      setJoiningGroupId(null);
    }
  };

  const filteredPosts = React.useMemo(() => {
    if (feedFilter === "all") return posts;
    if (feedFilter === "review")
      return posts.filter((p) => p.postType === "review");
    if (feedFilter === "collection") {
      return posts.filter((p) => p.postType === "collection_share");
    }
    return posts;
  }, [posts, feedFilter]);

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return;

    setIsLoadingMore(true);
    try {
      const res = await loadMoreFeedAction({ cursor: nextCursor, limit: 15 });
      if (res.success && res.data) {
        setPosts((prev) => [...prev, ...res.data!.posts]);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch (err) {
      console.error("Load more feed error:", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Kanongram Hero & Nav Hub */}
      <div className="border-border bg-surface rounded-[var(--radius-panel)] border p-4 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-primary/15 border-primary/30 text-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-button)] border shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-text text-xl font-bold tracking-tight sm:text-2xl">
                Kanongram
              </h1>
              <p className="text-text-secondary text-xs sm:text-sm">
                Social discovery, community verdicts, creator profiles, and
                clubs
              </p>
            </div>
          </div>
        </div>

        {/* Kanongram Hub Sub-Navigation Bar */}
        <div className="border-border/70 mt-6 flex flex-wrap items-center gap-2 border-t pt-4">
          {/* 1. Community Tab (Live) */}
          <button
            type="button"
            onClick={() => setActiveTab("community")}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-[var(--radius-button)] px-3.5 py-2 text-xs font-semibold transition-all",
              activeTab === "community"
                ? "border-border bg-surface-2 text-text border shadow-xs"
                : "text-muted hover:text-text hover:bg-surface-2/60 border border-transparent"
            )}
          >
            <Rss className="h-3.5 w-3.5" />
            <span>Community</span>
          </button>

          {/* 2. People Search Tab (Live) */}
          <button
            type="button"
            onClick={() => setActiveTab("people")}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-[var(--radius-button)] px-3.5 py-2 text-xs font-semibold transition-all",
              activeTab === "people"
                ? "border-border bg-surface-2 text-text border shadow-xs"
                : "text-muted hover:text-text hover:bg-surface-2/60 border border-transparent"
            )}
          >
            <Users className="h-3.5 w-3.5" />
            <span>People</span>
          </button>

          {/* 3. Groups Tab (Live) */}
          <button
            type="button"
            onClick={() => setActiveTab("groups")}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-[var(--radius-button)] px-3.5 py-2 text-xs font-semibold transition-all",
              activeTab === "groups"
                ? "border-border bg-surface-2 text-text border shadow-xs"
                : "text-muted hover:text-text hover:bg-surface-2/60 border border-transparent"
            )}
          >
            <UsersRound className="h-3.5 w-3.5" />
            <span>Groups</span>
          </button>

          {/* 4. Chats Tab (Reserved / Coming Soon) */}
          <div
            className="text-muted/60 border-border/40 bg-surface-2/30 flex cursor-not-allowed items-center gap-2 rounded-[var(--radius-button)] border px-3.5 py-2 text-xs font-medium opacity-60 select-none"
            title="Chats feature coming soon"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Chats</span>
            <span className="border-border/60 bg-surface-2 text-muted py-0.2 rounded px-1.5 font-mono text-[9px] uppercase">
              Soon
            </span>
          </div>
        </div>
      </div>

      {/* VIEW: 1. COMMUNITY FEED TAB */}
      {activeTab === "community" && (
        <div className="space-y-6">
          {/* Feed Filter Bar */}
          <div className="border-border bg-surface flex flex-col justify-between gap-3 rounded-[var(--radius-panel)] border p-3.5 sm:flex-row sm:items-center">
            <span className="text-text-secondary font-mono text-xs font-medium">
              Timeline Activity
            </span>

            {/* Filter Pills */}
            <div className="bg-surface-2 border-border/80 flex items-center gap-1 rounded-[var(--radius-button)] border p-1">
              <button
                type="button"
                onClick={() => setFeedFilter("all")}
                className={cn(
                  "cursor-pointer rounded px-2.5 py-1 text-xs font-semibold transition-colors",
                  feedFilter === "all"
                    ? "bg-surface text-text shadow-xs"
                    : "text-muted hover:text-text"
                )}
              >
                All Activity
              </button>
              <button
                type="button"
                onClick={() => setFeedFilter("review")}
                className={cn(
                  "flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors",
                  feedFilter === "review"
                    ? "bg-surface text-text shadow-xs"
                    : "text-muted hover:text-text"
                )}
              >
                <MessageSquare className="h-3 w-3" />
                <span>Reviews</span>
              </button>
              <button
                type="button"
                onClick={() => setFeedFilter("collection")}
                className={cn(
                  "flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors",
                  feedFilter === "collection"
                    ? "bg-surface text-text shadow-xs"
                    : "text-muted hover:text-text"
                )}
              >
                <FolderHeart className="h-3 w-3" />
                <span>Collections</span>
              </button>
            </div>
          </div>

          {/* Posts List */}
          {filteredPosts.length === 0 ? (
            <div className="border-border bg-surface space-y-4 rounded-[var(--radius-panel)] border p-12 text-center shadow-xs">
              <div className="bg-surface-2 border-border/80 mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
                <Compass className="text-muted h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-heading text-text text-base font-bold">
                  No activity found
                </h3>
                <p className="text-muted text-xs">
                  {feedFilter === "all"
                    ? "No reviews or shared collections yet. Explore titles to write the first review!"
                    : feedFilter === "review"
                      ? "No reviews found in the feed."
                      : "No collection shares found in the feed."}
                </p>
              </div>
              <div className="pt-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/browse">
                    <span>Browse Titles</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPosts.map((post) => {
                if (post.postType === "review") {
                  return (
                    <ReviewPostCard
                      key={post.id}
                      post={post}
                      currentUserId={currentUserId}
                    />
                  );
                }
                if (post.postType === "collection_share") {
                  return (
                    <CollectionPostCard
                      key={post.id}
                      post={post}
                      currentUserId={currentUserId}
                    />
                  );
                }
                if (post.postType === "verdict_share") {
                  return (
                    <VerdictSharePostCard
                      key={post.id}
                      post={post}
                      currentUserId={currentUserId}
                    />
                  );
                }
                if (post.postType === "badge") {
                  return (
                    <BadgePostCard
                      key={post.id}
                      post={post}
                      currentUserId={currentUserId}
                    />
                  );
                }
                return null;
              })}

              {/* Load More Trigger */}
              {hasMore && (
                <div className="pt-4 text-center">
                  <Button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={isLoadingMore}
                    variant="outline"
                    className="w-full sm:w-auto"
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Loading more posts...</span>
                      </>
                    ) : (
                      <span>Load More Activity</span>
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW: 2. PEOPLE SEARCH TAB */}
      {activeTab === "people" && (
        <div className="space-y-6">
          {/* Search Input Bar */}
          <div className="border-border bg-surface rounded-[var(--radius-panel)] border p-4 shadow-xs">
            <div className="border-border bg-surface-2/60 focus-within:border-primary/50 focus-within:ring-primary/20 flex items-center gap-3 rounded-[var(--radius-button)] border px-3.5 py-2.5 transition-all focus-within:ring-2">
              {isSearchingPeople ? (
                <Loader2 className="text-primary h-4 w-4 shrink-0 animate-spin" />
              ) : (
                <Search className="text-muted h-4 w-4 shrink-0" />
              )}
              <input
                type="text"
                value={peopleQuery}
                onChange={(e) => handlePeopleInputChange(e.target.value)}
                placeholder="Search people by username or display name..."
                className="text-text placeholder:text-muted flex-1 bg-transparent text-sm outline-none"
                aria-label="Search people"
                autoFocus
              />
              {peopleQuery && (
                <button
                  type="button"
                  onClick={() => handlePeopleInputChange("")}
                  className="text-muted hover:text-text cursor-pointer text-xs transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* People Search Results */}
          {peopleQuery.trim().length < 2 ? (
            <div className="border-border bg-surface space-y-3 rounded-[var(--radius-panel)] border p-12 text-center shadow-xs">
              <div className="bg-surface-2 border-border/80 mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
                <Users className="text-muted h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-heading text-text text-base font-bold">
                  Find Anime & Manga Fans
                </h3>
                <p className="text-muted text-xs">
                  Type at least 2 characters to discover members, curators, and
                  friends.
                </p>
              </div>
            </div>
          ) : isSearchingPeople && peopleResults.length === 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="border-border/60 bg-surface flex h-20 animate-pulse items-center gap-3.5 rounded-[var(--radius-card)] border p-4"
                >
                  <div className="bg-surface-2 h-10 w-10 rounded-[var(--radius-button)]" />
                  <div className="flex-1 space-y-2">
                    <div className="bg-surface-2 h-3.5 w-1/2 rounded" />
                    <div className="bg-surface-2 h-2.5 w-1/3 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : peopleResults.length === 0 && hasSearchedPeople ? (
            <div className="border-border bg-surface space-y-2 rounded-[var(--radius-panel)] border p-12 text-center shadow-xs">
              <h3 className="font-heading text-text text-base font-bold">
                No people found matching &quot;{peopleQuery}&quot;
              </h3>
              <p className="text-muted text-xs">
                Check the username spelling or try a different name.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-muted font-mono text-xs">
                Found {peopleResults.length}{" "}
                {peopleResults.length === 1 ? "person" : "people"}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {peopleResults.map((user) => (
                  <Link
                    key={user.id}
                    href={`/u/${user.username}`}
                    className="border-border bg-surface hover:border-primary/50 hover:bg-surface-2/40 group flex items-center justify-between gap-3.5 rounded-[var(--radius-card)] border p-4 shadow-xs transition-all"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <UserAvatar
                        username={user.username}
                        avatarColor={user.avatarColor}
                        size="lg"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-text group-hover:text-primary truncate text-sm font-bold transition-colors">
                            {user.displayName || user.username}
                          </span>
                          {user.isPrivate && (
                            <span
                              className="border-border/80 bg-surface-2 text-muted py-0.2 inline-flex items-center gap-1 rounded border px-1.5 font-mono text-[9px]"
                              title="Private profile"
                            >
                              <Lock className="h-2.5 w-2.5" />
                              <span>Private</span>
                            </span>
                          )}
                        </div>
                        <div className="text-muted truncate font-mono text-xs">
                          @{user.username}
                        </div>
                        {user.bio && (
                          <p className="text-text-secondary line-clamp-1 text-xs">
                            {user.bio}
                          </p>
                        )}
                        <div className="text-muted font-mono text-[11px]">
                          {user.followerCount}{" "}
                          {user.followerCount === 1 ? "follower" : "followers"}
                        </div>
                      </div>
                    </div>

                    <ArrowRight className="text-muted group-hover:text-primary h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW: 3. GROUPS TAB */}
      {activeTab === "groups" && (
        <div className="space-y-6">
          {/* Header Action Bar: Search Input + Create Group Button */}
          <div className="border-border bg-surface flex flex-col justify-between gap-3 rounded-[var(--radius-panel)] border p-4 shadow-xs sm:flex-row sm:items-center">
            <div className="border-border bg-surface-2/60 focus-within:border-primary/50 focus-within:ring-primary/20 flex flex-1 items-center gap-3 rounded-[var(--radius-button)] border px-3.5 py-2 transition-all focus-within:ring-2">
              {isSearchingGroups ? (
                <Loader2 className="text-primary h-4 w-4 shrink-0 animate-spin" />
              ) : (
                <Search className="text-muted h-4 w-4 shrink-0" />
              )}
              <input
                type="text"
                value={groupsQuery}
                onChange={(e) => setGroupsQuery(e.target.value)}
                placeholder="Search community clubs and groups..."
                className="text-text placeholder:text-muted flex-1 bg-transparent text-sm outline-none"
                aria-label="Search groups"
              />
              {groupsQuery && (
                <button
                  type="button"
                  onClick={() => setGroupsQuery("")}
                  className="text-muted hover:text-text cursor-pointer text-xs transition-colors"
                >
                  Clear
                </button>
              )}
            </div>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                if (!currentUserId) {
                  router.push("/login?next=/kanongram");
                  return;
                }
                setIsCreateGroupOpen(true);
              }}
              className="shrink-0"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              <span>Create Group</span>
            </Button>
          </div>

          {/* Section: Your Groups (if member of any) */}
          {myGroups.length > 0 && !groupsQuery && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-text text-sm font-bold tracking-tight">
                  Your Groups ({myGroups.length})
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {myGroups.map((group) => (
                  <Link
                    key={group.id}
                    href={`/groups/${group.slug}`}
                    className="border-border bg-surface hover:border-primary/50 hover:bg-surface-2/40 group flex items-center justify-between gap-3.5 rounded-[var(--radius-card)] border p-3.5 shadow-xs transition-all"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[var(--radius-button)]">
                        <GeneratedCover
                          id={group.id}
                          title={group.name}
                          size="xs"
                          aspectRatio="square"
                          showTypeBadge={false}
                          showDetails={false}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-text group-hover:text-primary truncate text-sm font-bold transition-colors">
                            {group.name}
                          </span>
                          {!group.isPublic && (
                            <Lock className="text-amber h-3 w-3 shrink-0" />
                          )}
                        </div>
                        <div className="text-muted flex items-center gap-2 font-mono text-[11px]">
                          <span>
                            {group.memberCount}{" "}
                            {group.memberCount === 1 ? "member" : "members"}
                          </span>
                          <span>•</span>
                          <span className="text-primary font-semibold capitalize">
                            {group.viewerMembership?.role || "member"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <ArrowRight className="text-muted group-hover:text-primary h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Section: Discover Public Groups */}
          <div className="space-y-3">
            <h2 className="font-heading text-text text-sm font-bold tracking-tight">
              {groupsQuery ? `Search Results` : `Discover Groups`}
            </h2>

            {publicGroups.length === 0 ? (
              <div className="border-border bg-surface space-y-3 rounded-[var(--radius-panel)] border p-12 text-center shadow-xs">
                <div className="bg-surface-2 border-border/80 mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
                  <UsersRound className="text-muted h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-heading text-text text-base font-bold">
                    {groupsQuery
                      ? `No groups found matching "${groupsQuery}"`
                      : "No public groups available yet"}
                  </h3>
                  <p className="text-muted text-xs">
                    {groupsQuery
                      ? "Try a different search keyword or create a new group!"
                      : "Be the first creator to start a community club!"}
                  </p>
                </div>
                {!groupsQuery && (
                  <div className="pt-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        if (!currentUserId) {
                          router.push("/login?next=/kanongram");
                          return;
                        }
                        setIsCreateGroupOpen(true);
                      }}
                    >
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      <span>Create First Group</span>
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {publicGroups.map((group) => {
                  const isMember =
                    group.viewerMembership?.status === "accepted";
                  const isPending =
                    group.viewerMembership?.status === "pending";
                  const isJoining = joiningGroupId === group.id;

                  return (
                    <div
                      key={group.id}
                      className="border-border bg-surface hover:border-border/80 flex flex-col justify-between rounded-[var(--radius-card)] border p-4 shadow-xs transition-all"
                    >
                      <div className="space-y-3">
                        {/* Top: Cover + Title + Public/Private Badge */}
                        <div className="flex items-start gap-3.5">
                          <Link
                            href={`/groups/${group.slug}`}
                            className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-[var(--radius-button)] shadow-xs transition-transform hover:scale-105"
                          >
                            <GeneratedCover
                              id={group.id}
                              title={group.name}
                              size="sm"
                              aspectRatio="square"
                              showTypeBadge={false}
                              showDetails={false}
                              className="h-full w-full object-cover"
                            />
                          </Link>

                          <div className="min-w-0 flex-1 space-y-1">
                            <Link
                              href={`/groups/${group.slug}`}
                              className="text-text hover:text-primary font-heading line-clamp-1 text-sm font-bold transition-colors sm:text-base"
                            >
                              {group.name}
                            </Link>

                            <div className="flex flex-wrap items-center gap-2">
                              <span className="border-border/70 bg-surface-2 text-text-secondary inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px]">
                                {group.isPublic ? (
                                  <>
                                    <Globe className="h-2.5 w-2.5" />
                                    <span>Public</span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="text-amber h-2.5 w-2.5" />
                                    <span>Private</span>
                                  </>
                                )}
                              </span>

                              <span className="text-muted font-mono text-[11px]">
                                {group.memberCount}{" "}
                                {group.memberCount === 1 ? "member" : "members"}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Description */}
                        {group.description && (
                          <p className="text-text-secondary line-clamp-2 text-xs leading-relaxed">
                            {group.description}
                          </p>
                        )}
                      </div>

                      {/* Bottom Footer: Owner Attribution + Action Button */}
                      <div className="border-border/40 mt-4 flex items-center justify-between border-t pt-3">
                        <Link
                          href={`/u/${group.owner.username}`}
                          className="group flex min-w-0 items-center gap-1.5 focus:outline-none"
                        >
                          <UserAvatar
                            username={group.owner.username}
                            avatarColor={group.owner.avatarColor}
                            size="sm"
                          />
                          <span className="text-muted group-hover:text-text truncate font-mono text-[11px] transition-colors">
                            @{group.owner.username}
                          </span>
                        </Link>

                        <div className="flex items-center gap-2">
                          {isMember ? (
                            <Link
                              href={`/groups/${group.slug}`}
                              className="border-border bg-surface-2 text-text hover:border-primary/50 inline-flex items-center gap-1 rounded-[var(--radius-button)] border px-3 py-1.5 text-xs font-semibold transition-colors"
                            >
                              <Check className="text-success h-3 w-3" />
                              <span>Joined</span>
                            </Link>
                          ) : isPending ? (
                            <button
                              type="button"
                              disabled
                              className="border-border/60 bg-surface-2/60 text-muted inline-flex cursor-default items-center gap-1 rounded-[var(--radius-button)] border px-3 py-1.5 text-xs font-medium"
                            >
                              <Clock className="text-amber h-3 w-3" />
                              <span>Requested</span>
                            </button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              onClick={() => handleJoinGroup(group)}
                              disabled={isJoining}
                              className="h-7 px-3 text-xs"
                            >
                              {isJoining ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <span>Join</span>
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Load More Trigger */}
            {groupsHasMore && (
              <div className="pt-4 text-center">
                <Button
                  type="button"
                  onClick={handleLoadMoreGroups}
                  disabled={isLoadingMoreGroups}
                  variant="outline"
                  className="w-full sm:w-auto"
                >
                  {isLoadingMoreGroups ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading more groups...</span>
                    </>
                  ) : (
                    <span>Load More Groups</span>
                  )}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Group Dialog */}
      <CreateGroupDialog
        open={isCreateGroupOpen}
        onOpenChange={setIsCreateGroupOpen}
      />
    </div>
  );
}
