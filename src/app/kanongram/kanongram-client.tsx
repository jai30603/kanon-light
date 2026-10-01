"use client";

import * as React from "react";
import Link from "next/link";
import { FeedPost, FeedResult } from "@/features/feed/queries";
import {
  loadMoreFeedAction,
  createTextPostAction,
} from "@/features/feed/actions";
import { ReviewPostCard } from "@/components/feed/review-post-card";
import { TextPostCard } from "@/components/feed/text-post-card";
import { CollectionPostCard } from "@/components/feed/collection-post-card";
import { BadgePostCard } from "@/components/feed/badge-post-card";
import { VerdictSharePostCard } from "@/components/feed/verdict-share-post-card";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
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
  Send,
  FileText,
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
  currentUserId?: string | null;
}

export function KanongramClient({
  initialData,
  currentUserId,
}: KanongramClientProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = React.useState<"community" | "people">(
    "community"
  );

  // Feed State
  const [posts, setPosts] = React.useState<FeedPost[]>(initialData.posts);
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialData.nextCursor
  );
  const [hasMore, setHasMore] = React.useState(initialData.hasMore);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [feedFilter, setFeedFilter] = React.useState<
    "all" | "text_post" | "review" | "collection"
  >("all");

  // Text Post Composer State
  const [textPostBody, setTextPostBody] = React.useState("");
  const [isPosting, setIsPosting] = React.useState(false);

  // People Search State
  const [peopleQuery, setPeopleQuery] = React.useState("");
  const [peopleResults, setPeopleResults] = React.useState<KanongramUserItem[]>(
    []
  );
  const [isSearchingPeople, setIsSearchingPeople] = React.useState(false);
  const [hasSearchedPeople, setHasSearchedPeople] = React.useState(false);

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

  const handleCreateTextPost = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textPostBody.trim();
    if (!trimmed || isPosting) return;

    if (!currentUserId) {
      toast({
        title: "Login Required",
        description: "Please sign in to post updates.",
        type: "danger",
      });
      return;
    }

    setIsPosting(true);
    try {
      const res = await createTextPostAction({ body: trimmed });
      if (res.success && res.data) {
        toast({
          title: "Post Published",
          description: "Your update is live on the Community feed.",
          type: "success",
        });
        setTextPostBody("");
        // Prepend newly created post
        const newPost: FeedPost = {
          id: res.data.postId,
          postType: "text_post",
          createdAt: new Date(),
          author: {
            id: currentUserId,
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
        setPosts((prev) => [newPost, ...prev]);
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
        description: "Failed to publish post. Please try again.",
        type: "danger",
      });
    } finally {
      setIsPosting(false);
    }
  };

  const handlePostDeleted = (deletedId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== deletedId));
  };

  const filteredPosts = React.useMemo(() => {
    if (feedFilter === "all") return posts;
    if (feedFilter === "text_post") {
      return posts.filter((p) => p.postType === "text_post");
    }
    if (feedFilter === "review") {
      return posts.filter((p) => p.postType === "review");
    }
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
                Social discovery, community verdicts, updates, and creator
                profiles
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

          {/* 3. Groups Tab (Reserved / Coming in Stage 2 with Chats) */}
          <div
            className="text-muted/60 border-border/40 bg-surface-2/30 flex cursor-not-allowed items-center gap-2 rounded-[var(--radius-button)] border px-3.5 py-2 text-xs font-medium opacity-60 select-none"
            title="Groups feature coming soon with Chats"
          >
            <UsersRound className="h-3.5 w-3.5" />
            <span>Groups</span>
            <span className="border-border/60 bg-surface-2 text-muted py-0.2 rounded px-1.5 font-mono text-[9px] uppercase">
              Soon
            </span>
          </div>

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
          {/* Inline Text Post Compose Box (Visible when logged in) */}
          {currentUserId && (
            <div className="border-border bg-surface space-y-3 rounded-[var(--radius-panel)] border p-4 shadow-xs sm:p-5">
              <div className="flex items-center gap-2">
                <Sparkles className="text-brand-orange h-4 w-4 shrink-0" />
                <h3 className="font-heading text-text text-sm font-bold">
                  Share an Update
                </h3>
              </div>

              <form onSubmit={handleCreateTextPost} className="space-y-3">
                <Textarea
                  value={textPostBody}
                  onChange={(e) => setTextPostBody(e.target.value)}
                  placeholder="What are you watching, reading, or thinking about? Share a quick update..."
                  rows={3}
                  maxLength={500}
                  className="w-full text-sm"
                />

                <div className="flex items-center justify-between pt-1">
                  <span className="text-muted font-mono text-xs">
                    {textPostBody.length}/500
                  </span>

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
              </form>
            </div>
          )}

          {/* Feed Filter Bar */}
          <div className="border-border bg-surface flex flex-col justify-between gap-3 rounded-[var(--radius-panel)] border p-3.5 sm:flex-row sm:items-center">
            <span className="text-text-secondary font-mono text-xs font-medium">
              Timeline Activity
            </span>

            {/* Filter Pills */}
            <div className="bg-surface-2 border-border/80 flex flex-wrap items-center gap-1 rounded-[var(--radius-button)] border p-1">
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
                All
              </button>
              <button
                type="button"
                onClick={() => setFeedFilter("text_post")}
                className={cn(
                  "flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors",
                  feedFilter === "text_post"
                    ? "bg-surface text-text shadow-xs"
                    : "text-muted hover:text-text"
                )}
              >
                <FileText className="h-3 w-3" />
                <span>Posts</span>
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
                    ? "No status updates, reviews, or shared collections yet. Be the first to share an update!"
                    : feedFilter === "text_post"
                      ? "No text status updates found in the feed."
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
                if (post.postType === "text_post") {
                  return (
                    <TextPostCard
                      key={post.id}
                      post={post}
                      currentUserId={currentUserId}
                      onDeleted={handlePostDeleted}
                    />
                  );
                }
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
    </div>
  );
}
