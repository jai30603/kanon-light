"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { FeedPost, FeedResult } from "@/features/feed/queries";
import { loadMoreFeedAction } from "@/features/feed/actions";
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
  UsersRound,
  Plus,
  Tv,
  Newspaper,
} from "lucide-react";
import { motion } from "motion/react";
import {
  StaggerList,
  PressableCard,
  TabTransition,
  usePrefersReducedMotion,
} from "@/components/motion";
import { cn } from "@/lib/utils";
import { NewsCard } from "@/components/news/news-card";
import { SubmitNewsDialog } from "@/components/news/submit-news-dialog";
import type { NewsItemDTO, ListNewsResult } from "@/features/news/queries";
import {
  loadMoreNewsAction,
  approveNewsItemAction,
  rejectNewsItemAction,
  listPendingSubmissionsAction,
} from "@/features/news/actions";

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
  isAdmin?: boolean;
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
  isAdmin = false,
}: KanongramClientProps) {
  const { toast } = useToast();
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
  const [posts, setPosts] = React.useState<FeedPost[]>(initialData.posts);
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialData.nextCursor
  );
  const [hasMore, setHasMore] = React.useState(initialData.hasMore);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [feedFilter, setFeedFilter] = React.useState<
    "all" | "text_post" | "review" | "collection"
  >("all");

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
        console.error("People search error:", err);
        setPeopleResults([]);
      } finally {
        setIsSearchingPeople(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [peopleQuery]);

  const handlePostCreated = (newPost: FeedPost) => {
    setPosts((prev) => [newPost, ...prev]);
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
      console.error("Load more news error:", err);
    } finally {
      setIsLoadingMoreNews(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      {/* 1. DESKTOP STICKY SIDEBAR NAVIGATION */}
      <aside className="hidden w-64 shrink-0 space-y-4 lg:sticky lg:top-20 lg:block">
        <div className="border-border bg-surface rounded-none border p-4 shadow-xs">
          {/* Brand & Section Header */}
          <div className="border-border/70 mb-4 flex items-center gap-3 border-b pb-3.5">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center transition-transform duration-200 hover:scale-105">
              <Image
                src="/kanongram-logo.png"
                alt="Kanongram Logo"
                width={40}
                height={40}
                unoptimized
                priority
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="font-heading text-text text-sm font-bold tracking-tight">
                Kanongram
              </h2>
              <p className="text-text-secondary text-[11px]">Social Hub</p>
            </div>
          </div>

          {/* Nav List */}
          <nav className="space-y-1">
            {/* 1. Community */}
            <button
              type="button"
              onClick={() => handleTabChange("community")}
              className={cn(
                "relative flex w-full cursor-pointer items-center justify-between rounded-none px-3 py-2 text-xs font-semibold transition-colors duration-200 select-none",
                activeTab === "community"
                  ? "text-text font-bold"
                  : "text-muted hover:text-text hover:bg-surface-2/50"
              )}
            >
              {activeTab === "community" && (
                <motion.div
                  layoutId={
                    prefersReduced ? undefined : "kanongram-desktop-active-pill"
                  }
                  className="border-border border-l-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-l-[3px] shadow-xs"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              )}
              <div className="relative z-10 flex items-center gap-2.5">
                <motion.div
                  whileTap={{ scale: 0.82, rotate: -6 }}
                  whileHover={{ scale: 1.15 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                  className="shrink-0"
                >
                  <Rss className="text-brand-orange h-4 w-4" />
                </motion.div>
                <span>Community</span>
              </div>
              {posts.length > 0 && (
                <span className="text-muted border-border/70 bg-surface relative z-10 rounded-none px-1.5 py-0.5 font-mono text-[10px]">
                  {posts.length}
                </span>
              )}
            </button>

            {/* 2. News */}
            <button
              type="button"
              onClick={() => handleTabChange("news")}
              className={cn(
                "relative flex w-full cursor-pointer items-center justify-between rounded-none px-3 py-2 text-xs font-semibold transition-colors duration-200 select-none",
                activeTab === "news"
                  ? "text-text font-bold"
                  : "text-muted hover:text-text hover:bg-surface-2/50"
              )}
            >
              {activeTab === "news" && (
                <motion.div
                  layoutId={
                    prefersReduced ? undefined : "kanongram-desktop-active-pill"
                  }
                  className="border-border border-l-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-l-[3px] shadow-xs"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              )}
              <div className="relative z-10 flex items-center gap-2.5">
                <motion.div
                  whileTap={{ scale: 0.82, rotate: -6 }}
                  whileHover={{ scale: 1.15 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                  className="shrink-0"
                >
                  <Newspaper className="text-brand-orange h-4 w-4" />
                </motion.div>
                <span>News</span>
              </div>
              {newsItems.length > 0 && (
                <span className="text-muted border-border/70 bg-surface relative z-10 rounded-none px-1.5 py-0.5 font-mono text-[10px]">
                  {newsItems.length}
                </span>
              )}
            </button>

            {/* 3. People */}
            <button
              type="button"
              onClick={() => handleTabChange("people")}
              className={cn(
                "relative flex w-full cursor-pointer items-center justify-between rounded-none px-3 py-2 text-xs font-semibold transition-colors duration-200 select-none",
                activeTab === "people"
                  ? "text-text font-bold"
                  : "text-muted hover:text-text hover:bg-surface-2/50"
              )}
            >
              {activeTab === "people" && (
                <motion.div
                  layoutId={
                    prefersReduced ? undefined : "kanongram-desktop-active-pill"
                  }
                  className="border-border border-l-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-l-[3px] shadow-xs"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              )}
              <div className="relative z-10 flex items-center gap-2.5">
                <motion.div
                  whileTap={{ scale: 0.82, rotate: -6 }}
                  whileHover={{ scale: 1.15 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                  className="shrink-0"
                >
                  <Users className="h-4 w-4" />
                </motion.div>
                <span>People</span>
              </div>
            </button>

            {/* 3. Trailers */}
            <button
              type="button"
              onClick={() => handleTabChange("trailers")}
              className={cn(
                "relative flex w-full cursor-pointer items-center justify-between rounded-none px-3 py-2 text-xs font-semibold transition-colors duration-200 select-none",
                activeTab === "trailers"
                  ? "text-text font-bold"
                  : "text-muted hover:text-text hover:bg-surface-2/50"
              )}
            >
              {activeTab === "trailers" && (
                <motion.div
                  layoutId={
                    prefersReduced ? undefined : "kanongram-desktop-active-pill"
                  }
                  className="border-border border-l-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-l-[3px] shadow-xs"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              )}
              <div className="relative z-10 flex items-center gap-2.5">
                <motion.div
                  whileTap={{ scale: 0.82, rotate: -6 }}
                  whileHover={{ scale: 1.15 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                  className="shrink-0"
                >
                  <Tv className="text-brand-orange h-4 w-4" />
                </motion.div>
                <span>Trailers</span>
              </div>
              {newReleases && newReleases.length > 0 ? (
                <span className="border-brand-orange/40 bg-brand-orange/15 text-brand-orange relative z-10 rounded-none px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase">
                  New
                </span>
              ) : (
                trailersData && (
                  <span className="text-muted border-border/70 bg-surface relative z-10 rounded-none px-1.5 py-0.5 font-mono text-[10px]">
                    {trailersData.totalCount}
                  </span>
                )
              )}
            </button>

            {/* 4. Groups (Reserved / Coming Soon) */}
            <div
              className="text-muted/60 border-border/40 bg-surface-2/30 flex cursor-not-allowed items-center justify-between rounded-none border px-3 py-2 text-xs font-medium opacity-60 select-none"
              title="Groups feature coming soon with Chats"
            >
              <div className="flex items-center gap-2.5">
                <UsersRound className="h-4 w-4" />
                <span>Groups</span>
              </div>
              <span className="border-border/60 bg-surface-2 text-muted py-0.2 rounded-none px-1.5 font-mono text-[9px] uppercase">
                Soon
              </span>
            </div>

            {/* 5. Chats (Active) */}
            <button
              type="button"
              onClick={() => handleTabChange("chats")}
              className={cn(
                "relative flex w-full cursor-pointer items-center justify-between rounded-none px-3 py-2 text-xs font-semibold transition-colors duration-200 select-none",
                activeTab === "chats"
                  ? "text-text font-bold"
                  : "text-muted hover:text-text hover:bg-surface-2/50"
              )}
            >
              {activeTab === "chats" && (
                <motion.div
                  layoutId={
                    prefersReduced ? undefined : "kanongram-desktop-active-pill"
                  }
                  className="border-border border-l-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-l-[3px] shadow-xs"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              )}
              <div className="relative z-10 flex items-center gap-2.5">
                <motion.div
                  whileTap={{ scale: 0.82, rotate: -6 }}
                  whileHover={{ scale: 1.15 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                  className="shrink-0"
                >
                  <MessageCircle className="text-brand-orange h-4 w-4" />
                </motion.div>
                <span>Chats</span>
              </div>
              {initialRequests.length > 0 ? (
                <span className="border-brand-orange/40 bg-brand-orange/15 text-brand-orange relative z-10 rounded-none px-1.5 py-0.5 font-mono text-[9px] font-bold">
                  {initialRequests.length}
                </span>
              ) : (
                initialConversations.some((c) => c.isUnread) && (
                  <span className="bg-primary relative z-10 h-2 w-2 rounded-none" />
                )
              )}
            </button>
          </nav>
        </div>
      </aside>

      {/* 2. MOBILE TOP NAVIGATION ROW (< lg) */}
      <div className="border-border bg-surface block rounded-none border p-2.5 shadow-xs lg:hidden">
        <div className="border-border/60 mb-2.5 flex items-center gap-2.5 border-b pb-2">
          <div className="relative flex h-7 w-7 shrink-0 items-center justify-center">
            <Image
              src="/kanongram-icon.png"
              alt="Kanongram Logo"
              width={28}
              height={28}
              unoptimized
              priority
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <h2 className="font-heading text-text text-xs font-bold tracking-tight">
              Kanongram
            </h2>
            <p className="text-text-secondary text-[10px]">Social Hub</p>
          </div>
        </div>
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {/* Community */}
          <button
            type="button"
            onClick={() => handleTabChange("community")}
            className={cn(
              "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-none px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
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
                className="border-border border-b-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-b-2 shadow-xs"
                transition={{ type: "spring", stiffness: 450, damping: 32 }}
              />
            )}
            <motion.div
              whileTap={{ scale: 0.82, rotate: -6 }}
              whileHover={{ scale: 1.15 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="relative z-10 shrink-0"
            >
              <Rss className="text-brand-orange h-3.5 w-3.5" />
            </motion.div>
            <span className="relative z-10">Community</span>
          </button>

          {/* News */}
          <button
            type="button"
            onClick={() => handleTabChange("news")}
            className={cn(
              "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-none px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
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
                className="border-border border-b-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-b-2 shadow-xs"
                transition={{ type: "spring", stiffness: 450, damping: 32 }}
              />
            )}
            <motion.div
              whileTap={{ scale: 0.82, rotate: -6 }}
              whileHover={{ scale: 1.15 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="relative z-10 shrink-0"
            >
              <Newspaper className="text-brand-orange h-3.5 w-3.5" />
            </motion.div>
            <span className="relative z-10">News</span>
          </button>

          {/* People */}
          <button
            type="button"
            onClick={() => handleTabChange("people")}
            className={cn(
              "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-none px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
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
                className="border-border border-b-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-b-2 shadow-xs"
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

          {/* Trailers */}
          <button
            type="button"
            onClick={() => handleTabChange("trailers")}
            className={cn(
              "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-none px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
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
                className="border-border border-b-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-b-2 shadow-xs"
                transition={{ type: "spring", stiffness: 450, damping: 32 }}
              />
            )}
            <motion.div
              whileTap={{ scale: 0.82, rotate: -6 }}
              whileHover={{ scale: 1.15 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="relative z-10 shrink-0"
            >
              <Tv className="text-brand-orange h-3.5 w-3.5" />
            </motion.div>
            <span className="relative z-10">Trailers</span>
            {newReleases && newReleases.length > 0 && (
              <span className="bg-brand-orange relative z-10 h-1.5 w-1.5 rounded-none" />
            )}
          </button>

          {/* Chats */}
          <button
            type="button"
            onClick={() => handleTabChange("chats")}
            className={cn(
              "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-none px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none",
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
                className="border-border border-b-brand-orange bg-surface-2 absolute inset-0 -z-0 rounded-none border border-b-2 shadow-xs"
                transition={{ type: "spring", stiffness: 450, damping: 32 }}
              />
            )}
            <motion.div
              whileTap={{ scale: 0.82, rotate: -6 }}
              whileHover={{ scale: 1.15 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="relative z-10 shrink-0"
            >
              <MessageCircle className="text-brand-orange h-3.5 w-3.5" />
            </motion.div>
            <span className="relative z-10">Chats</span>
            {initialRequests.length > 0 ? (
              <span className="border-brand-orange/40 bg-brand-orange/15 text-brand-orange py-0.2 relative z-10 rounded-none px-1 font-mono text-[8px] font-bold">
                {initialRequests.length}
              </span>
            ) : (
              initialConversations.some((c) => c.isUnread) && (
                <span className="bg-primary relative z-10 h-1.5 w-1.5 rounded-none" />
              )
            )}
          </button>

          {/* Groups (Soon) */}
          <div
            className="text-muted/60 border-border/40 bg-surface-2/30 flex shrink-0 cursor-not-allowed items-center gap-1.5 rounded-none border px-2.5 py-1.5 text-xs font-medium opacity-60 select-none"
            title="Groups feature coming soon with Chats"
          >
            <UsersRound className="h-3.5 w-3.5" />
            <span>Groups</span>
            <span className="border-border/60 bg-surface-2 text-muted py-0.2 rounded-none px-1 font-mono text-[8px] uppercase">
              Soon
            </span>
          </div>
        </div>
      </div>

      {/* 3. MAIN CONTENT AREA */}
      <main className="min-w-0 flex-1 space-y-6">
        <TabTransition tabKey={activeTab}>
          {/* VIEW: 1. COMMUNITY FEED TAB */}
          {activeTab === "community" && (
            <div className="space-y-6">
              {/* Feed Filter & Create Header Bar */}
              <div className="border-border bg-surface flex flex-col justify-between gap-3 rounded-none border p-3.5 sm:flex-row sm:items-center">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-text-secondary font-mono text-xs font-medium">
                    Timeline Activity
                  </span>

                  {/* Desktop Create Button */}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (!currentUserId) {
                        toast({
                          title: "Login Required",
                          description: "Please sign in to post updates.",
                          type: "danger",
                        });
                        return;
                      }
                      setIsCreateOpen(true);
                    }}
                    className="gap-1.5 font-semibold sm:hidden"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Post</span>
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                  {/* Filter Pills */}
                  <div className="bg-surface-2 border-border/80 flex flex-wrap items-center gap-1 rounded-none border p-0.5">
                    <button
                      type="button"
                      onClick={() => setFeedFilter("all")}
                      className={cn(
                        "cursor-pointer rounded-none px-2.5 py-1 text-xs font-semibold transition-colors",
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
                        "cursor-pointer rounded-none px-2.5 py-1 text-xs font-semibold transition-colors",
                        feedFilter === "text_post"
                          ? "bg-surface text-text shadow-xs"
                          : "text-muted hover:text-text"
                      )}
                    >
                      Posts
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedFilter("review")}
                      className={cn(
                        "cursor-pointer rounded-none px-2.5 py-1 text-xs font-semibold transition-colors",
                        feedFilter === "review"
                          ? "bg-surface text-text shadow-xs"
                          : "text-muted hover:text-text"
                      )}
                    >
                      Reviews
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedFilter("collection")}
                      className={cn(
                        "cursor-pointer rounded-none px-2.5 py-1 text-xs font-semibold transition-colors",
                        feedFilter === "collection"
                          ? "bg-surface text-text shadow-xs"
                          : "text-muted hover:text-text"
                      )}
                    >
                      Collections
                    </button>
                  </div>

                  {/* Desktop Create Button */}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (!currentUserId) {
                        toast({
                          title: "Login Required",
                          description: "Please sign in to post updates.",
                          type: "danger",
                        });
                        return;
                      }
                      setIsCreateOpen(true);
                    }}
                    className="hidden gap-1.5 font-semibold sm:inline-flex"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create Post</span>
                  </Button>
                </div>
              </div>

              {/* Post Feed List */}
              {filteredPosts.length === 0 ? (
                <div className="border-border bg-surface flex flex-col items-center justify-center rounded-none border border-dashed p-12 text-center">
                  <div className="bg-surface-2 text-muted mb-3 flex h-12 w-12 items-center justify-center rounded-none">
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
              ) : (
                <>
                  <StaggerList className="space-y-4">
                    {filteredPosts.map((post) => {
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
                          className="rounded-none"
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
                </>
              )}
            </div>
          )}

          {/* VIEW: 2. NEWS TAB */}
          {activeTab === "news" && (
            <div className="space-y-6">
              {/* Header Bar with Sub-tabs and Submit News CTA */}
              <div className="border-border bg-surface flex flex-col justify-between gap-3 rounded-none border p-3.5 sm:flex-row sm:items-center">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Newspaper className="text-brand-orange h-4 w-4" />
                    <span className="text-text-secondary font-mono text-xs font-medium">
                      Industry & Community Dispatches
                    </span>
                  </div>

                  {/* Mobile Submit News Button */}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (!currentUserId) {
                        toast({
                          title: "Login Required",
                          description: "Please sign in to submit news.",
                          type: "danger",
                        });
                        return;
                      }
                      setIsSubmitNewsOpen(true);
                    }}
                    className="gap-1.5 font-semibold sm:hidden"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Submit</span>
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                  {/* News Subtab Filter Pills */}
                  <div className="bg-surface-2 border-border/80 flex flex-wrap items-center gap-1 rounded-none border p-0.5">
                    <button
                      type="button"
                      onClick={() => setNewsFilter("all")}
                      className={cn(
                        "cursor-pointer rounded-none px-2.5 py-1 text-xs font-semibold transition-colors",
                        newsFilter === "all"
                          ? "bg-surface text-text shadow-xs"
                          : "text-muted hover:text-text"
                      )}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewsFilter("aggregated")}
                      className={cn(
                        "cursor-pointer rounded-none px-2.5 py-1 text-xs font-semibold transition-colors",
                        newsFilter === "aggregated"
                          ? "bg-surface text-text shadow-xs"
                          : "text-muted hover:text-text"
                      )}
                    >
                      Aggregated
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewsFilter("community")}
                      className={cn(
                        "cursor-pointer rounded-none px-2.5 py-1 text-xs font-semibold transition-colors",
                        newsFilter === "community"
                          ? "bg-surface text-text shadow-xs"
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
                          "flex cursor-pointer items-center gap-1 rounded-none px-2.5 py-1 text-xs font-semibold transition-colors",
                          newsFilter === "pending"
                            ? "bg-surface text-text shadow-xs"
                            : "text-muted hover:text-text"
                        )}
                      >
                        <span>Review Queue</span>
                        {pendingNews.length > 0 && (
                          <span className="border-amber/40 bg-amber/20 text-amber py-0.2 rounded-none px-1 font-mono text-[9px] font-bold">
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
                    onClick={() => {
                      if (!currentUserId) {
                        toast({
                          title: "Login Required",
                          description: "Please sign in to submit news.",
                          type: "danger",
                        });
                        return;
                      }
                      setIsSubmitNewsOpen(true);
                    }}
                    className="hidden gap-1.5 font-semibold sm:inline-flex"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Submit News</span>
                  </Button>
                </div>
              </div>

              {/* News Items List */}
              {isLoadingPending && newsFilter === "pending" ? (
                <div className="border-border bg-surface flex flex-col items-center justify-center rounded-none border p-12 text-center shadow-xs">
                  <Loader2 className="text-brand-orange mb-3 h-8 w-8 animate-spin" />
                  <h4 className="text-text text-sm font-semibold">
                    Loading Review Queue...
                  </h4>
                  <p className="text-muted mx-auto mt-1 max-w-sm text-xs">
                    Fetching pending submissions awaiting moderation.
                  </p>
                </div>
              ) : displayedNews.length === 0 ? (
                <div className="border-border bg-surface rounded-none border p-12 text-center shadow-xs">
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
                    className="border-border bg-surface text-text hover:bg-surface-2 rounded-none px-6 text-xs font-semibold"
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
              <div className="border-border bg-surface rounded-none border p-4 shadow-xs">
                <div className="relative flex items-center">
                  <Search className="text-muted pointer-events-none absolute left-3.5 h-4 w-4" />
                  <input
                    type="text"
                    value={peopleQuery}
                    onChange={(e) => handlePeopleInputChange(e.target.value)}
                    placeholder="Search members by username or display name..."
                    className="border-border bg-surface-2 text-text placeholder:text-muted focus:border-primary focus:ring-primary/20 w-full rounded-none border py-2.5 pr-4 pl-10 text-sm transition-colors focus:ring-2 focus:outline-none"
                  />
                  {isSearchingPeople && (
                    <Loader2 className="text-muted absolute right-3.5 h-4 w-4 animate-spin" />
                  )}
                </div>
              </div>

              {/* People Results / Guidance */}
              {!hasSearchedPeople || peopleQuery.trim().length < 2 ? (
                <div className="border-border bg-surface flex flex-col items-center justify-center rounded-none border border-dashed p-10 text-center">
                  <div className="bg-surface-2 text-muted mb-3 flex h-10 w-10 items-center justify-center rounded-none">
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
                <div className="border-border bg-surface flex flex-col items-center justify-center rounded-none border border-dashed p-10 text-center">
                  <div className="bg-surface-2 text-muted mb-3 flex h-10 w-10 items-center justify-center rounded-none">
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
                        className="rounded-none"
                      >
                        <Link
                          href={`/u/${user.username}`}
                          className="border-border bg-surface hover:border-primary/50 hover:bg-surface-2/40 group flex h-full items-center justify-between gap-3.5 rounded-none border p-4 shadow-xs transition-all"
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
                                    className="border-border/80 bg-surface-2 text-muted py-0.2 inline-flex items-center gap-1 rounded-none border px-1.5 font-mono text-[9px]"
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
                                {user.followerCount === 1
                                  ? "follower"
                                  : "followers"}
                              </div>
                            </div>
                          </div>

                          <ArrowRight className="text-muted group-hover:text-primary h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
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
              />
            </div>
          )}
        </TabTransition>
      </main>

      {/* Mobile Floating Action Button (FAB) */}
      <button
        type="button"
        onClick={() => {
          if (!currentUserId) {
            toast({
              title: "Login Required",
              description: "Please sign in to post updates.",
              type: "danger",
            });
            return;
          }
          setIsCreateOpen(true);
        }}
        className="bg-primary hover:bg-primary/90 text-primary-foreground border-primary/40 focus:ring-primary/50 fixed right-5 bottom-20 z-40 flex h-12 w-12 cursor-pointer items-center justify-center rounded-none border shadow-xl transition-transform hover:scale-105 focus:ring-2 focus:outline-none active:scale-95 sm:hidden"
        aria-label="Create new post"
      >
        <Plus className="h-6 w-6" />
      </button>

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
