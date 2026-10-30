"use client";

import * as React from "react";
import Link from "next/link";
import { FeedPost, FeedResult } from "@/features/feed/queries";
import {
  FeedTab,
  FeedPostTypeFilter,
  shouldShowCaughtUpMarker,
} from "@/features/feed/rules";
import {
  loadMoreFeedAction,
  getNewPostsCountAction,
} from "@/features/feed/actions";
import { ReviewPostCard } from "@/components/feed/review-post-card";
import { TextPostCard } from "@/components/feed/text-post-card";
import { CollectionPostCard } from "@/components/feed/collection-post-card";
import { BadgePostCard } from "@/components/feed/badge-post-card";
import { VerdictSharePostCard } from "@/components/feed/verdict-share-post-card";
import { CreatePostDialog } from "@/components/feed/create-post-dialog";
import { TrailersClient } from "@/app/trailers/trailers-client";
import { ChatHub } from "@/components/chats/chat-hub";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { Title } from "@/lib/types";
import { TrailersResult } from "@/features/catalog/queries";
import { ConversationSummary } from "@/features/chats/queries";
import {
  Rss,
  MessageSquare,
  Loader2,
  ArrowRight,
  Users,
  Search,
  Lock,
  MessageCircle,
  Plus,
  Tv,
  Newspaper,
  CheckCircle2,
  ArrowUp,
} from "lucide-react";
import { motion } from "motion/react";
import {
  StaggerList,
  PressableCard,
  TabTransition,
  usePrefersReducedMotion,
} from "@/components/motion";
import { cn, formatCompactCount } from "@/lib/utils";
import { NewsCard } from "@/components/news/news-card";
import { SubmitNewsDialog } from "@/components/news/submit-news-dialog";
import { KanongramRightRail } from "@/components/kanongram/kanongram-right-rail";
import type { SuggestedProfile } from "@/features/follows/queries";
import type { NewsItemDTO, ListNewsResult } from "@/features/news/queries";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { logger } from "@/lib/logger";
import {
  loadMoreNewsAction,
  listPendingSubmissionsAction,
} from "@/features/news/actions";
import {
  approveNewsItemAction,
  rejectNewsItemAction,
} from "@/features/admin/news";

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
  initialTab?: string;
  trailersData?: TrailersResult;
  newReleases?: Title[];
  currentTrailerType?: string;
  initialConversations?: ConversationSummary[];
  initialRequests?: ConversationSummary[];
  initialNewsData?: ListNewsResult;
  suggestedUsers?: SuggestedProfile[];
  isAdmin?: boolean;
  initialChatId?: string | null;
  initialSubTab?: "chats" | "requests";
  initialFeedTab?: FeedTab;
  initialPostType?: FeedPostTypeFilter;
  followingTabEnabled?: boolean;
}

type TabType = "community" | "news" | "people" | "trailers" | "chats";

export function KanongramClient({
  initialData,
  currentUserId,
  initialTab = "community",
  trailersData,
  newReleases = [],
  currentTrailerType = "all",
  initialConversations = [],
  initialRequests = [],
  initialNewsData,
  suggestedUsers = [],
  isAdmin = false,
  initialChatId = null,
  initialSubTab = "chats",
  initialFeedTab = "discover",
  initialPostType = "all",
  followingTabEnabled = true,
}: KanongramClientProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const prefersReduced = usePrefersReducedMotion();
  const [activeTab, setActiveTab] = React.useState<TabType>(
    initialTab === "news" ||
      initialTab === "people" ||
      initialTab === "trailers" ||
      initialTab === "chats"
      ? (initialTab as TabType)
      : "community"
  );

  // Feed State
  const [feedTab, setFeedTab] = React.useState<FeedTab>(initialFeedTab);
  const [feedFilter, setFeedFilter] =
    React.useState<FeedPostTypeFilter>(initialPostType);
  const [posts, setPosts] = React.useState<FeedPost[]>(initialData.posts);
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialData.nextCursor
  );
  const [hasMore, setHasMore] = React.useState(initialData.hasMore);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [isFilterLoading, setIsFilterLoading] = React.useState(false);
  const [newPostsCount, setNewPostsCount] = React.useState<number>(0);
  const lastNewPostsPollRef = React.useRef<number>(0);

  // News State
  const [newsItems, setNewsItems] = React.useState<NewsItemDTO[]>(
    initialNewsData?.items || []
  );
  const [newsCursor, setNewsCursor] = React.useState<string | null>(
    initialNewsData?.nextCursor || null
  );
  const [newsHasMore, setNewsHasMore] = React.useState(
    initialNewsData?.hasMore || false
  );
  const [isLoadingMoreNews, setIsLoadingMoreNews] = React.useState(false);
  const [newsFilter, setNewsFilter] = React.useState<
    "all" | "aggregated" | "community" | "pending"
  >("all");
  const [isSubmitNewsOpen, setIsSubmitNewsOpen] = React.useState(false);
  const [pendingNews, setPendingNews] = React.useState<NewsItemDTO[]>([]);
  const [isLoadingPending, setIsLoadingPending] = React.useState(false);

  // Create Post Dialog State
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);

  // People Search State
  const [peopleQuery, setPeopleQuery] = React.useState("");
  const [peopleResults, setPeopleResults] = React.useState<KanongramUserItem[]>(
    []
  );
  const [isSearchingPeople, setIsSearchingPeople] = React.useState(false);
  const [hasSearchedPeople, setHasSearchedPeople] = React.useState(false);

  const handleTabChange = (tab: TabType) => {
    if (!currentUserId && (tab === "people" || tab === "chats")) {
      return;
    }
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (tab === "community") {
        params.delete("tab");
      } else {
        params.set("tab", tab);
      }
      const newUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState(null, "", newUrl);
    }
  };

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
        logger.error("People search error", err);
        setPeopleResults([]);
      } finally {
        setIsSearchingPeople(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [peopleQuery]);

  // Poll for new posts when window gains focus (visibilitychange), throttled to at most once per 60s
  React.useEffect(() => {
    if (!currentUserId) return;

    const checkNewPosts = async () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastNewPostsPollRef.current < 60_000) return;
      lastNewPostsPollRef.current = now;

      // Find the newest post currently displayed
      const newestPost = posts[0];
      if (!newestPost) return;

      try {
        const res = await getNewPostsCountAction({
          feedTab,
          newestPostCreatedAt: new Date(newestPost.createdAt).toISOString(),
          newestPostId: newestPost.id,
        });

        if (res.success && res.data && res.data.count > 0) {
          setNewPostsCount(res.data.count);
        }
      } catch (err) {
        logger.error("Failed to check for new posts", err);
      }
    };

    document.addEventListener("visibilitychange", checkNewPosts);
    return () => {
      document.removeEventListener("visibilitychange", checkNewPosts);
    };
  }, [currentUserId, feedTab, posts]);

  const handleRefreshNewPosts = async () => {
    setNewPostsCount(0);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    setIsFilterLoading(true);
    try {
      const res = await loadMoreFeedAction({
        feedTab,
        postType: feedFilter,
        limit: 15,
      });
      if (res.success && res.data) {
        setPosts(res.data.posts);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch (err) {
      logger.error("Failed to refresh feed with new posts", err);
    } finally {
      setIsFilterLoading(false);
    }
  };

  const handlePostCreated = (newPost: FeedPost) => {
    setNewPostsCount(0);
    setPosts((prev) => [newPost, ...prev]);
  };

  const handlePostDeleted = (deletedId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== deletedId));
  };

  const handleFeedTabChange = async (newTab: FeedTab) => {
    if (newTab === feedTab) return;
    setNewPostsCount(0);
    setFeedTab(newTab);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      params.set("feed", newTab);
      const newUrl = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState(null, "", newUrl);
    }
    setIsFilterLoading(true);
    try {
      const res = await loadMoreFeedAction({
        feedTab: newTab,
        postType: feedFilter,
        limit: 15,
      });
      if (res.success && res.data) {
        setPosts(res.data.posts);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch (err) {
      logger.error("Failed to change feed tab", err);
    } finally {
      setIsFilterLoading(false);
    }
  };

  const handleFilterChange = async (newFilter: FeedPostTypeFilter) => {
    if (newFilter === feedFilter) return;
    setNewPostsCount(0);
    setFeedFilter(newFilter);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (newFilter === "all") {
        params.delete("postType");
      } else {
        params.set("postType", newFilter);
      }
      const newSearch = params.toString() ? `?${params.toString()}` : "";
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${newSearch}`
      );
    }
    setIsFilterLoading(true);
    try {
      const res = await loadMoreFeedAction({
        feedTab,
        postType: newFilter,
        limit: 15,
      });
      if (res.success && res.data) {
        setPosts(res.data.posts);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch (err) {
      logger.error("Failed to change feed filter", err);
    } finally {
      setIsFilterLoading(false);
    }
  };

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return;

    setIsLoadingMore(true);
    try {
      const res = await loadMoreFeedAction({
        cursor: nextCursor,
        limit: 15,
        feedTab,
        postType: feedFilter,
      });
      if (res.success && res.data) {
        setPosts((prev) => [...prev, ...res.data!.posts]);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch (err) {
      logger.error("Load more feed error", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // News Handlers & Memo
  const displayedNews = React.useMemo(() => {
    if (newsFilter === "pending") return pendingNews;
    if (newsFilter === "aggregated") {
      return newsItems.filter((i) => i.sourceType === "rss");
    }
    if (newsFilter === "community") {
      return newsItems.filter((i) => i.sourceType !== "rss");
    }
    return newsItems;
  }, [newsItems, pendingNews, newsFilter]);

  const loadPendingSubmissions = React.useCallback(async () => {
    if (!isAdmin) return;
    setIsLoadingPending(true);
    try {
      const res = await listPendingSubmissionsAction();
      if (res.success && res.data) {
        const formatted: NewsItemDTO[] = res.data.map((item) => ({
          id: item.id,
          sourceType: "user",
          headline: item.headline,
          excerpt: item.excerpt,
          sourceName: item.sourceName,
          sourceUrl: item.sourceUrl,
          status: "pending",
          publishedAt: item.createdAt,
          createdAt: item.createdAt,
          author: item.submittedBy,
        }));
        setPendingNews(formatted);
      }
    } catch {
      // ignore
    } finally {
      setIsLoadingPending(false);
    }
  }, [isAdmin]);

  const handleApproveNews = async (id: string) => {
    try {
      const res = await approveNewsItemAction(id);
      if (res.success) {
        toast({
          title: "Approved",
          description: "News item approved and published.",
          type: "success",
        });
        setPendingNews((prev) => prev.filter((p) => p.id !== id));
      } else {
        toast({
          title: "Error",
          description: res.error || "Failed to approve news item.",
          type: "danger",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    }
  };

  const handleRejectNews = async (id: string) => {
    try {
      const res = await rejectNewsItemAction(id);
      if (res.success) {
        toast({
          title: "Rejected",
          description: "News item rejected.",
          type: "info",
        });
        setPendingNews((prev) => prev.filter((p) => p.id !== id));
      } else {
        toast({
          title: "Error",
          description: res.error || "Failed to reject news item.",
          type: "danger",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    }
  };

  const handleLoadMoreNews = async () => {
    if (!newsCursor || isLoadingMoreNews) return;

    setIsLoadingMoreNews(true);
    try {
      const res = await loadMoreNewsAction({
        cursor: newsCursor,
        sourceFilter: newsFilter === "pending" ? "all" : newsFilter,
        limit: 15,
      });
      if (res.success && res.data) {
        setNewsItems((prev) => [...prev, ...res.data!.items]);
        setNewsCursor(res.data.nextCursor);
        setNewsHasMore(res.data.hasMore);
      }
    } catch (err) {
      logger.error("Load more news error", err);
    } finally {
      setIsLoadingMoreNews(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      {/* MOBILE TOP NAVIGATION ROW (< lg) */}
      <div className="border-border bg-surface block rounded-[var(--radius-card)] border p-2 shadow-xs lg:hidden">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {/* Community */}
          <button
            type="button"
            onClick={() => handleTabChange("community")}
            className={cn(
              "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
              activeTab === "community"
                ? "text-text font-bold"
                : "text-muted hover:text-text hover:bg-surface-2/50"
            )}
          >
            {activeTab === "community" && (
              <motion.div
                layoutId={
                  prefersReduced ? undefined : "kanongram-mobile-active-pill"
                }
                className="border-border bg-surface-2 absolute inset-0 -z-0 rounded-full border shadow-xs"
                transition={{ type: "spring", stiffness: 450, damping: 32 }}
              />
            )}
            <motion.div
              whileTap={{ scale: 0.82, rotate: -6 }}
              whileHover={{ scale: 1.15 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="relative z-10 shrink-0"
            >
              <Rss className="text-accent-fg h-3.5 w-3.5" />
            </motion.div>
            <span className="relative z-10">Community</span>
          </button>

          {/* News */}
          <button
            type="button"
            onClick={() => handleTabChange("news")}
            className={cn(
              "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
              activeTab === "news"
                ? "text-text font-bold"
                : "text-muted hover:text-text hover:bg-surface-2/50"
            )}
          >
            {activeTab === "news" && (
              <motion.div
                layoutId={
                  prefersReduced ? undefined : "kanongram-mobile-active-pill"
                }
                className="border-border bg-surface-2 absolute inset-0 -z-0 rounded-full border shadow-xs"
                transition={{ type: "spring", stiffness: 450, damping: 32 }}
              />
            )}
            <motion.div
              whileTap={{ scale: 0.82, rotate: -6 }}
              whileHover={{ scale: 1.15 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="relative z-10 shrink-0"
            >
              <Newspaper className="text-accent-fg h-3.5 w-3.5" />
            </motion.div>
            <span className="relative z-10">News</span>
          </button>

          {/* People (Authenticated only) */}
          {currentUserId && (
            <button
              type="button"
              onClick={() => handleTabChange("people")}
              className={cn(
                "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
                activeTab === "people"
                  ? "text-text font-bold"
                  : "text-muted hover:text-text hover:bg-surface-2/50"
              )}
            >
              {activeTab === "people" && (
                <motion.div
                  layoutId={
                    prefersReduced ? undefined : "kanongram-mobile-active-pill"
                  }
                  className="border-border bg-surface-2 absolute inset-0 -z-0 rounded-full border shadow-xs"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              )}
              <motion.div
                whileTap={{ scale: 0.82, rotate: -6 }}
                whileHover={{ scale: 1.15 }}
                transition={{ type: "spring", stiffness: 500, damping: 15 }}
                className="relative z-10 shrink-0"
              >
                <Users className="h-3.5 w-3.5" />
              </motion.div>
              <span className="relative z-10">People</span>
            </button>
          )}

          {/* Trailers */}
          <button
            type="button"
            onClick={() => handleTabChange("trailers")}
            className={cn(
              "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
              activeTab === "trailers"
                ? "text-text font-bold"
                : "text-muted hover:text-text hover:bg-surface-2/50"
            )}
          >
            {activeTab === "trailers" && (
              <motion.div
                layoutId={
                  prefersReduced ? undefined : "kanongram-mobile-active-pill"
                }
                className="border-border bg-surface-2 absolute inset-0 -z-0 rounded-full border shadow-xs"
                transition={{ type: "spring", stiffness: 450, damping: 32 }}
              />
            )}
            <motion.div
              whileTap={{ scale: 0.82, rotate: -6 }}
              whileHover={{ scale: 1.15 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="relative z-10 shrink-0"
            >
              <Tv className="text-accent-fg h-3.5 w-3.5" />
            </motion.div>
            <span className="relative z-10">Trailers</span>
            {newReleases && newReleases.length > 0 && (
              <span className="bg-primary relative z-10 h-1.5 w-1.5 rounded-full" />
            )}
          </button>

          {/* Chats (Authenticated only) */}
          {currentUserId && (
            <button
              type="button"
              onClick={() => handleTabChange("chats")}
              className={cn(
                "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
                activeTab === "chats"
                  ? "text-text font-bold"
                  : "text-muted hover:text-text hover:bg-surface-2/50"
              )}
            >
              {activeTab === "chats" && (
                <motion.div
                  layoutId={
                    prefersReduced ? undefined : "kanongram-mobile-active-pill"
                  }
                  className="border-border bg-surface-2 absolute inset-0 -z-0 rounded-full border shadow-xs"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              )}
              <motion.div
                whileTap={{ scale: 0.82, rotate: -6 }}
                whileHover={{ scale: 1.15 }}
                transition={{ type: "spring", stiffness: 500, damping: 15 }}
                className="relative z-10 shrink-0"
              >
                <MessageCircle className="text-accent-fg h-3.5 w-3.5" />
              </motion.div>
              <span className="relative z-10">Chats</span>
              {initialRequests.length > 0 ? (
                <span className="border-accent-fg/40 bg-accent-soft text-accent-fg py-0.2 relative z-10 rounded-full px-1.5 font-mono text-[8px] font-bold">
                  {initialRequests.length}
                </span>
              ) : (
                initialConversations.some((c) => c.isUnread) && (
                  <span className="bg-primary relative z-10 h-1.5 w-1.5 rounded-full" />
                )
              )}
            </button>
          )}
        </div>
      </div>

      {/* 3. MAIN CONTENT AREA */}
      <main className="min-w-0 flex-1 space-y-6">
        <TabTransition tabKey={activeTab}>
          {/* VIEW: 1. COMMUNITY FEED TAB */}
          {activeTab === "community" && (
            <div className="space-y-6">
              {/* Following & Discover Top-level Tabs (Authenticated only & enabled) */}
              {currentUserId && followingTabEnabled && (
                <div className="border-border/80 flex items-center gap-2 border-b pb-3">
                  <button
                    type="button"
                    onClick={() => handleFeedTabChange("following")}
                    className={cn(
                      "cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-200 select-none",
                      feedTab === "following"
                        ? "bg-surface-2 text-text border-border border font-bold shadow-xs"
                        : "text-muted hover:text-text hover:bg-surface-2/50"
                    )}
                  >
                    Following
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFeedTabChange("discover")}
                    className={cn(
                      "cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-200 select-none",
                      feedTab === "discover"
                        ? "bg-surface-2 text-text border-border border font-bold shadow-xs"
                        : "text-muted hover:text-text hover:bg-surface-2/50"
                    )}
                  >
                    Discover
                  </button>
                </div>
              )}

              {/* Feed Filter & Create Header Bar */}
              <div className="border-border bg-surface flex flex-col justify-between gap-3 rounded-[var(--radius-card)] border p-3.5 sm:flex-row sm:items-center">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-text-secondary font-mono text-xs font-medium">
                    Timeline Activity
                  </span>

                  {/* Mobile Create Button (Auth only) */}
                  {currentUserId && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setIsCreateOpen(true)}
                      className="gap-1.5 font-semibold sm:hidden"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Post</span>
                    </Button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                  {/* Filter Pills */}
                  <div className="bg-surface-2 border-border/80 flex flex-wrap items-center gap-1 rounded-full border p-1">
                    <button
                      type="button"
                      onClick={() => handleFilterChange("all")}
                      className={cn(
                        "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                        feedFilter === "all"
                          ? "bg-surface text-text shadow-xs"
                          : "text-muted hover:text-text"
                      )}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFilterChange("text_post")}
                      className={cn(
                        "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                        feedFilter === "text_post"
                          ? "bg-surface text-text shadow-xs"
                          : "text-muted hover:text-text"
                      )}
                    >
                      Posts
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFilterChange("review")}
                      className={cn(
                        "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                        feedFilter === "review"
                          ? "bg-surface text-text shadow-xs"
                          : "text-muted hover:text-text"
                      )}
                    >
                      Reviews
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFilterChange("collection")}
                      className={cn(
                        "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                        feedFilter === "collection"
                          ? "bg-surface text-text shadow-xs"
                          : "text-muted hover:text-text"
                      )}
                    >
                      Collections
                    </button>
                  </div>

                  {/* Desktop Create Button (Auth only) */}
                  {currentUserId && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setIsCreateOpen(true)}
                      className="hidden gap-1.5 font-semibold sm:inline-flex"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Create Post</span>
                    </Button>
                  )}
                </div>
              </div>

              {/* Post Feed List */}
              {isFilterLoading ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <Loader2 className="text-accent-fg h-6 w-6 animate-spin" />
                  <span className="text-muted mt-2 text-xs">
                    Loading feed...
                  </span>
                </div>
              ) : posts.length === 0 ? (
                feedTab === "following" ? (
                  <Card className="border-border bg-surface-2 rounded-[var(--radius-card)] p-8 text-center shadow-md">
                    <div className="bg-accent-soft border-primary/30 text-accent-fg mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border">
                      <Users className="h-6 w-6" />
                    </div>
                    <h3 className="font-heading text-text text-lg font-bold">
                      Follow people to fill your feed
                    </h3>
                    <p className="text-muted mx-auto mt-2 max-w-sm text-xs leading-relaxed">
                      When you follow creators, critics, and friends, their
                      reviews, collections, and updates will appear here.
                    </p>
                    <div className="mt-5 flex items-center justify-center gap-3">
                      <Button
                        type="button"
                        variant="primary"
                        size="default"
                        onClick={() => handleFeedTabChange("discover")}
                        className="rounded-full px-6"
                      >
                        Explore Discover
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="default"
                        onClick={() => handleTabChange("people")}
                        className="rounded-full px-6"
                      >
                        Find People
                      </Button>
                    </div>
                  </Card>
                ) : !currentUserId && initialData.isGuestLocked ? (
                  <Card className="border-border bg-surface-2 rounded-[var(--radius-card)] p-8 text-center shadow-md">
                    <div className="bg-accent-soft border-primary/30 text-accent-fg mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border">
                      <Lock className="h-6 w-6" />
                    </div>
                    <h3 className="font-heading text-text text-lg font-bold">
                      Log in to see more
                    </h3>
                    <p className="text-muted mx-auto mt-2 max-w-sm text-xs leading-relaxed">
                      Sign in or create an account to view the full community
                      timeline and personalized updates from people you follow.
                    </p>
                    <div className="mt-5 flex items-center justify-center gap-3">
                      <Button
                        asChild
                        variant="primary"
                        size="default"
                        className="rounded-full px-6"
                      >
                        <Link href="/login?next=/kanongram">Log In</Link>
                      </Button>
                      <Button
                        asChild
                        variant="outline"
                        size="default"
                        className="rounded-full px-6"
                      >
                        <Link href="/signup?next=/kanongram">Sign Up</Link>
                      </Button>
                    </div>
                  </Card>
                ) : (
                  <div className="border-border bg-surface flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed p-12 text-center">
                    <div className="bg-surface-2 text-muted mb-3 flex h-12 w-12 items-center justify-center rounded-2xl">
                      <MessageSquare className="h-6 w-6" />
                    </div>
                    <h3 className="font-heading text-text text-base font-bold">
                      No timeline posts found
                    </h3>
                    <p className="text-muted mt-1 max-w-sm text-xs">
                      {feedFilter === "all"
                        ? "Be the first to share an update, review, or collection with the community!"
                        : `No items matching the '${feedFilter}' filter yet.`}
                    </p>
                    {currentUserId && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setIsCreateOpen(true)}
                        className="mt-4 gap-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Create First Post</span>
                      </Button>
                    )}
                  </div>
                )
              ) : (
                <>
                  {/* Floating New Posts Pill */}
                  {newPostsCount > 0 && (
                    <div className="pointer-events-none sticky top-16 z-30 flex justify-center py-2">
                      <button
                        type="button"
                        onClick={handleRefreshNewPosts}
                        className="bg-primary text-primary-foreground hover:bg-primary-hover animate-in fade-in slide-in-from-top-2 pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold shadow-md transition-transform duration-200 active:scale-95"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                        <span>
                          {newPostsCount >= 99
                            ? "99+ new posts"
                            : `${newPostsCount} new posts`}
                        </span>
                      </button>
                    </div>
                  )}

                  <StaggerList className="space-y-4">
                    {posts.map((post) => {
                      let cardContent = null;
                      switch (post.postType) {
                        case "review":
                          cardContent = (
                            <ReviewPostCard
                              post={post}
                              currentUserId={currentUserId}
                            />
                          );
                          break;
                        case "text_post":
                          cardContent = (
                            <TextPostCard
                              post={post}
                              currentUserId={currentUserId}
                              onDeleted={handlePostDeleted}
                            />
                          );
                          break;
                        case "collection_share":
                          cardContent = (
                            <CollectionPostCard
                              post={post}
                              currentUserId={currentUserId}
                            />
                          );
                          break;
                        case "verdict_share":
                          cardContent = (
                            <VerdictSharePostCard
                              post={post}
                              currentUserId={currentUserId}
                            />
                          );
                          break;
                        case "badge":
                          cardContent = (
                            <BadgePostCard
                              post={post}
                              currentUserId={currentUserId}
                            />
                          );
                          break;
                        default:
                          cardContent = null;
                      }

                      if (!cardContent) return null;

                      return (
                        <PressableCard
                          key={post.id}
                          elevation="sm"
                          className="rounded-[var(--radius-card)]"
                        >
                          {cardContent}
                        </PressableCard>
                      );
                    })}
                  </StaggerList>

                  {/* Load More Feed Button */}
                  {hasMore && nextCursor && (
                    <div className="pt-2 text-center">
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
                            <span>Loading more activity...</span>
                          </>
                        ) : (
                          <span>Load More Activity</span>
                        )}
                      </Button>
                    </div>
                  )}

                  {/* "You're all caught up" Marker (Following tab end of list) */}
                  {shouldShowCaughtUpMarker({
                    feedTab,
                    hasMore,
                    postCount: posts.length,
                    isGuest: !currentUserId,
                  }) && (
                    <Card className="border-border bg-surface-2 mt-6 rounded-[var(--radius-card)] p-6 text-center shadow-xs">
                      <div className="bg-accent-soft border-primary/30 text-accent-fg mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <h3 className="font-heading text-text text-base font-bold">
                        You&apos;re all caught up
                      </h3>
                      <p className="text-muted mx-auto mt-1 max-w-sm text-xs leading-relaxed">
                        You&apos;ve seen all new posts from the people you
                        follow.
                      </p>
                      <div className="mt-4 flex items-center justify-center">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleFeedTabChange("discover")}
                          className="rounded-full px-5 text-xs font-semibold"
                        >
                          Explore Discover
                        </Button>
                      </div>
                    </Card>
                  )}

                  {/* Guest Lock Panel: Shown only for guests, only when more posts exist than the limit */}
                  {!currentUserId && initialData.isGuestLocked && (
                    <Card className="border-border bg-surface-2 mt-6 rounded-[var(--radius-card)] p-8 text-center shadow-md">
                      <div className="bg-accent-soft border-primary/30 text-accent-fg mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border">
                        <Lock className="h-6 w-6" />
                      </div>
                      <h3 className="font-heading text-text text-lg font-bold">
                        Log in to see more
                      </h3>
                      <p className="text-muted mx-auto mt-2 max-w-sm text-xs leading-relaxed">
                        Sign in or create an account to view the full community
                        timeline and personalized updates from people you
                        follow.
                      </p>
                      <div className="mt-5 flex items-center justify-center gap-3">
                        <Button
                          asChild
                          variant="primary"
                          size="default"
                          className="rounded-full px-6"
                        >
                          <Link href="/login?next=/kanongram">Log In</Link>
                        </Button>
                        <Button
                          asChild
                          variant="outline"
                          size="default"
                          className="rounded-full px-6"
                        >
                          <Link href="/signup?next=/kanongram">Sign Up</Link>
                        </Button>
                      </div>
                    </Card>
                  )}
                </>
              )}
            </div>
          )}

          {/* VIEW: 2. NEWS TAB */}
          {activeTab === "news" && (
            <div className="space-y-6">
              {/* Header Bar with Sub-tabs and Submit News CTA */}
              <div className="border-border bg-surface flex flex-col justify-between gap-3 rounded-[var(--radius-card)] border p-3.5 sm:flex-row sm:items-center">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Newspaper className="text-accent-fg h-4 w-4" />
                    <span className="text-text-secondary font-mono text-xs font-medium">
                      Industry & Community Dispatches
                    </span>
                  </div>

                  {/* Mobile Submit News Button */}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => requireAuth(() => setIsSubmitNewsOpen(true))}
                    className="gap-1.5 font-semibold sm:hidden"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Submit</span>
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                  {/* News Subtab Filter Pills */}
                  <div className="bg-surface-2 border-border/80 flex flex-wrap items-center gap-1 rounded-full border p-1">
                    <button
                      type="button"
                      onClick={() => setNewsFilter("all")}
                      className={cn(
                        "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                        newsFilter === "all"
                          ? "bg-surface text-text"
                          : "text-muted hover:text-text"
                      )}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewsFilter("aggregated")}
                      className={cn(
                        "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                        newsFilter === "aggregated"
                          ? "bg-surface text-text"
                          : "text-muted hover:text-text"
                      )}
                    >
                      Aggregated
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewsFilter("community")}
                      className={cn(
                        "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                        newsFilter === "community"
                          ? "bg-surface text-text"
                          : "text-muted hover:text-text"
                      )}
                    >
                      Community
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewsFilter("pending");
                          loadPendingSubmissions();
                        }}
                        className={cn(
                          "flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                          newsFilter === "pending"
                            ? "bg-surface text-text"
                            : "text-muted hover:text-text"
                        )}
                      >
                        <span>Review Queue</span>
                        {pendingNews.length > 0 && (
                          <span className="border-amber/40 bg-amber/20 text-amber py-0.2 rounded-full px-1.5 font-mono text-[9px] font-bold">
                            {pendingNews.length}
                          </span>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Desktop Submit News Button */}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => requireAuth(() => setIsSubmitNewsOpen(true))}
                    className="hidden gap-1.5 font-semibold sm:inline-flex"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Submit News</span>
                  </Button>
                </div>
              </div>

              {/* News Items List */}
              {isLoadingPending && newsFilter === "pending" ? (
                <div className="border-border bg-surface flex flex-col items-center justify-center rounded-[var(--radius-card)] border p-12 text-center">
                  <Loader2 className="text-accent-fg mb-3 h-8 w-8 animate-spin" />
                  <h4 className="text-text text-sm font-semibold">
                    Loading Review Queue...
                  </h4>
                  <p className="text-muted mx-auto mt-1 max-w-sm text-xs">
                    Fetching pending submissions awaiting moderation.
                  </p>
                </div>
              ) : displayedNews.length === 0 ? (
                <div className="border-border bg-surface rounded-[var(--radius-card)] border p-12 text-center">
                  <Newspaper className="text-muted mx-auto mb-3 h-8 w-8" />
                  <h4 className="text-text text-sm font-semibold">
                    {newsFilter === "pending"
                      ? "No pending submissions"
                      : "No news items found"}
                  </h4>
                  <p className="text-muted mx-auto mt-1 max-w-sm text-xs">
                    {newsFilter === "pending"
                      ? "The review queue is currently clear."
                      : newsFilter === "aggregated"
                        ? "No aggregated RSS articles available at this time. Run 'import:news' to fetch latest dispatches."
                        : "No community submissions found. Be the first to submit news!"}
                  </p>
                </div>
              ) : (
                <StaggerList className="space-y-4">
                  {displayedNews.map((item) => (
                    <NewsCard
                      key={item.id}
                      item={item}
                      onApprove={
                        newsFilter === "pending" ? handleApproveNews : undefined
                      }
                      onReject={
                        newsFilter === "pending" ? handleRejectNews : undefined
                      }
                      isModeration={newsFilter === "pending"}
                    />
                  ))}
                </StaggerList>
              )}

              {/* Load More Button */}
              {newsFilter !== "pending" && newsHasMore && (
                <div className="flex justify-center pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleLoadMoreNews}
                    disabled={isLoadingMoreNews}
                    className="border-border bg-surface text-text hover:bg-surface-2 rounded-full px-6 text-xs font-semibold"
                  >
                    {isLoadingMoreNews ? (
                      <>
                        <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                        <span>Loading Dispatches...</span>
                      </>
                    ) : (
                      <span>Load More News</span>
                    )}
                  </Button>
                </div>
              )}

              {/* Submit News Dialog */}
              <SubmitNewsDialog
                open={isSubmitNewsOpen}
                onOpenChange={setIsSubmitNewsOpen}
                currentUserId={currentUserId}
                onSubmitted={() => {
                  if (isAdmin) {
                    loadPendingSubmissions();
                  }
                }}
              />
            </div>
          )}

          {/* VIEW: 3. PEOPLE SEARCH TAB */}
          {activeTab === "people" && (
            <div className="space-y-4">
              {/* Search Input Bar */}
              <div className="border-border bg-surface-2 rounded-[var(--radius-card)] border p-4 shadow-xs">
                <div className="relative flex items-center">
                  <Search className="text-muted pointer-events-none absolute left-3.5 h-4 w-4" />
                  <input
                    type="text"
                    value={peopleQuery}
                    onChange={(e) => handlePeopleInputChange(e.target.value)}
                    placeholder="Search members by username or display name..."
                    className="border-border bg-surface text-text placeholder:text-muted focus:border-accent-fg focus:ring-ring/40 w-full rounded-full border py-2.5 pr-4 pl-10 text-sm transition-colors focus:ring-2 focus:outline-none"
                  />
                  {isSearchingPeople && (
                    <Loader2 className="text-muted absolute right-3.5 h-4 w-4 animate-spin" />
                  )}
                </div>
              </div>

              {/* People Results / Guidance */}
              {!hasSearchedPeople || peopleQuery.trim().length < 2 ? (
                <div className="border-border bg-surface-2/40 flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed p-10 text-center">
                  <div className="bg-surface border-border text-muted mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border shadow-xs">
                    <Users className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-text text-sm font-bold">
                    Discover Kanon Members
                  </h3>
                  <p className="text-muted mt-1 max-w-sm text-xs">
                    Type at least 2 characters above to search across public
                    member profiles, critics, and collectors.
                  </p>
                </div>
              ) : peopleResults.length === 0 && !isSearchingPeople ? (
                <div className="border-border bg-surface-2/40 flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed p-10 text-center">
                  <div className="bg-surface border-border text-muted mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border shadow-xs">
                    <Search className="h-5 w-5" />
                  </div>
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

                  <StaggerList className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {peopleResults.map((user) => (
                      <PressableCard
                        key={user.id}
                        elevation="sm"
                        className="rounded-[var(--radius-card)]"
                      >
                        <Link
                          href={`/u/${user.username}`}
                          className="border-border bg-surface-2 hover:border-primary/50 hover:bg-surface-2/80 group flex h-full items-center justify-between gap-3.5 rounded-[var(--radius-card)] border p-4 shadow-xs transition-all"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <UserAvatar
                              username={user.username}
                              avatarColor={user.avatarColor}
                              size="lg"
                            />
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-text group-hover:text-accent-fg truncate text-sm font-bold transition-colors">
                                  {user.displayName || user.username}
                                </span>
                                {user.isPrivate && (
                                  <span
                                    className="border-border/80 bg-surface text-muted py-0.2 inline-flex items-center gap-1 rounded-full border px-2 font-mono text-[9px]"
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
                              <div
                                className="text-muted font-mono text-[11px]"
                                title={`${user.followerCount.toLocaleString()} followers`}
                              >
                                {formatCompactCount(user.followerCount)}{" "}
                                {user.followerCount === 1
                                  ? "follower"
                                  : "followers"}
                              </div>
                            </div>
                          </div>

                          <ArrowRight className="text-muted group-hover:text-accent-fg h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </PressableCard>
                    ))}
                  </StaggerList>
                </div>
              )}
            </div>
          )}

          {/* VIEW: 3. TRAILERS TAB */}
          {activeTab === "trailers" && (
            <div className="space-y-6">
              <TrailersClient
                initialItems={trailersData?.items || []}
                initialNextCursor={trailersData?.nextCursor || null}
                totalCount={trailersData?.totalCount || 0}
                currentType={currentTrailerType}
                newReleases={newReleases}
                isEmbedded={true}
              />
            </div>
          )}

          {/* VIEW: 4. CHATS TAB */}
          {activeTab === "chats" && (
            <div>
              <ChatHub
                initialConversations={initialConversations}
                initialRequests={initialRequests}
                currentUserId={currentUserId}
                initialActiveId={initialChatId}
                initialSubTab={initialSubTab}
              />
            </div>
          )}
        </TabTransition>
      </main>

      {/* 4. RIGHT RAIL (Desktop Only, hidden below lg) */}
      {activeTab !== "chats" && (
        <KanongramRightRail
          suggestedUsers={suggestedUsers}
          newReleases={newReleases}
          newsItems={initialNewsData?.items}
          currentUserId={currentUserId}
          onTabChange={handleTabChange}
        />
      )}

      {/* Mobile Floating Action Button (FAB, Auth only) */}
      {currentUserId && (
        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground border-primary/40 focus:ring-ring/50 fixed right-5 bottom-20 z-40 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border shadow-xl transition-transform hover:scale-105 focus:ring-2 focus:outline-none active:scale-95 sm:hidden"
          aria-label="Create new post"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {/* Unified Create Post Dialog */}
      <CreatePostDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        currentUserId={currentUserId}
        onPostCreated={handlePostCreated}
      />
    </div>
  );
}
