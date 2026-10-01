"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { MediaType } from "@/lib/types";
import { TypeBadge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/ui/avatar";
import {
  Search,
  ArrowRight,
  Loader2,
  BookOpen,
  Users,
  Film,
  Lock,
} from "lucide-react";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn } from "@/lib/utils";

export interface TitleSearchItem {
  kind: "title";
  id: string;
  slug: string;
  type: MediaType;
  title: string;
  year: number;
  genres: string[];
  coverImageUrl?: string | null;
}

export interface UserSearchItem {
  kind: "user";
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarColor: string;
  isPrivate: boolean;
  followerCount: number;
}

export type GlobalSearchItem = TitleSearchItem | UserSearchItem;

interface GlobalSearchContextType {
  open: boolean;
  setOpen: (open: boolean) => void;
  openSearch: () => void;
}

const GlobalSearchContext = React.createContext<GlobalSearchContextType>({
  open: false,
  setOpen: () => {},
  openSearch: () => {},
});

export function useGlobalSearch() {
  return React.useContext(GlobalSearchContext);
}

export interface GlobalSearchProps {
  children: React.ReactNode;
}

export function GlobalSearch({ children }: GlobalSearchProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<"all" | "titles" | "people">(
    "all"
  );
  const [titleResults, setTitleResults] = React.useState<TitleSearchItem[]>([]);
  const [userResults, setUserResults] = React.useState<UserSearchItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [hasSearched, setHasSearched] = React.useState(false);

  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const resultsContainerRef = React.useRef<HTMLDivElement>(null);

  const openSearch = React.useCallback(() => {
    setOpen(true);
  }, []);

  // Keyboard shortcut Cmd/Ctrl + K
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleInputChange = (val: string) => {
    setQuery(val);
    if (val.trim().length < 2) {
      setTitleResults([]);
      setUserResults([]);
      setHasSearched(false);
      setIsLoading(false);
      setSelectedIndex(0);
    } else {
      setIsLoading(true);
      setHasSearched(true);
    }
  };

  // Debounced API search for both titles and users
  React.useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const [titlesRes, usersRes] = await Promise.allSettled([
          fetch(`/api/search?q=${encodeURIComponent(trimmed)}&limit=8`),
          fetch(`/api/search/users?q=${encodeURIComponent(trimmed)}&limit=8`),
        ]);

        if (titlesRes.status === "fulfilled" && titlesRes.value.ok) {
          const titlesData: Omit<TitleSearchItem, "kind">[] =
            await titlesRes.value.json();
          setTitleResults(
            titlesData.map((t) => ({ ...t, kind: "title" as const }))
          );
        } else {
          setTitleResults([]);
        }

        if (usersRes.status === "fulfilled" && usersRes.value.ok) {
          const usersData: Omit<UserSearchItem, "kind">[] =
            await usersRes.value.json();
          setUserResults(
            usersData.map((u) => ({ ...u, kind: "user" as const }))
          );
        } else {
          setUserResults([]);
        }

        setSelectedIndex(0);
      } catch (err) {
        console.error("Global search error:", err);
        setTitleResults([]);
        setUserResults([]);
        setSelectedIndex(0);
      } finally {
        setIsLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  // Combined flat list based on active tab
  const visibleItems = React.useMemo<GlobalSearchItem[]>(() => {
    if (activeTab === "titles") return titleResults;
    if (activeTab === "people") return userResults;
    return [...titleResults, ...userResults];
  }, [activeTab, titleResults, userResults]);

  const handleSelectTitle = (slug: string) => {
    setOpen(false);
    setQuery("");
    setTitleResults([]);
    setUserResults([]);
    setHasSearched(false);
    router.push(`/title/${slug}`);
  };

  const handleSelectUser = (username: string) => {
    setOpen(false);
    setQuery("");
    setTitleResults([]);
    setUserResults([]);
    setHasSearched(false);
    router.push(`/u/${username}`);
  };

  const handleSelectItem = (item: GlobalSearchItem) => {
    if (item.kind === "title") {
      handleSelectTitle(item.slug);
    } else {
      handleSelectUser(item.username);
    }
  };

  // Keyboard navigation within search dialog (Up, Down, Enter, Escape)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (visibleItems.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % visibleItems.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (visibleItems.length > 0) {
        setSelectedIndex(
          (prev) => (prev - 1 + visibleItems.length) % visibleItems.length
        );
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (visibleItems.length > 0 && visibleItems[selectedIndex]) {
        handleSelectItem(visibleItems[selectedIndex]);
      }
    }
  };

  return (
    <GlobalSearchContext.Provider value={{ open, setOpen, openSearch }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="border-border bg-surface top-[15%] w-[calc(100%-2rem)] max-w-xl translate-y-0 overflow-hidden p-0 shadow-2xl sm:top-[20%] sm:w-full"
          onKeyDown={handleKeyDown}
        >
          <DialogTitle className="sr-only">
            Global Search — Titles & People
          </DialogTitle>

          {/* Search Input Bar */}
          <div className="border-border bg-surface-2/50 flex items-center gap-2.5 border-b px-4 py-3">
            {isLoading ? (
              <Loader2 className="text-primary h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <Search className="text-muted h-4 w-4 shrink-0" />
            )}
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="Search anime, manga, manhwa, or people..."
              className="text-text placeholder:text-muted flex-1 bg-transparent text-sm outline-none focus:outline-none"
              aria-label="Search anime, manga, manhwa, or users"
              autoFocus
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  handleInputChange("");
                  inputRef.current?.focus();
                }}
                className="text-muted hover:text-text cursor-pointer rounded p-0.5 text-xs transition-colors"
                aria-label="Clear search input"
              >
                Clear
              </button>
            )}
            <kbd className="border-border bg-surface text-muted hidden items-center rounded border px-1.5 py-0.5 font-mono text-[10px] sm:inline-flex">
              ESC
            </kbd>
          </div>

          {/* Category Filter Tabs */}
          <div className="border-border/60 bg-surface-2/30 flex items-center gap-1 border-b px-3 py-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setActiveTab("all");
                setSelectedIndex(0);
              }}
              className={cn(
                "cursor-pointer rounded px-2.5 py-1 font-medium transition-colors",
                activeTab === "all"
                  ? "bg-surface text-text shadow-xs"
                  : "text-muted hover:text-text"
              )}
            >
              All {hasSearched && `(${visibleItems.length})`}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("titles");
                setSelectedIndex(0);
              }}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors",
                activeTab === "titles"
                  ? "bg-surface text-text shadow-xs"
                  : "text-muted hover:text-text"
              )}
            >
              <Film className="h-3 w-3" />
              <span>Titles</span>
              {hasSearched && (
                <span className="font-mono text-[10px] opacity-75">
                  ({titleResults.length})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("people");
                setSelectedIndex(0);
              }}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors",
                activeTab === "people"
                  ? "bg-surface text-text shadow-xs"
                  : "text-muted hover:text-text"
              )}
            >
              <Users className="h-3 w-3" />
              <span>People</span>
              {hasSearched && (
                <span className="font-mono text-[10px] opacity-75">
                  ({userResults.length})
                </span>
              )}
            </button>
          </div>

          {/* Search Results List */}
          <div
            ref={resultsContainerRef}
            className="max-h-[380px] space-y-1 overflow-y-auto p-2"
          >
            {/* Header / Empty Prompt */}
            {query.trim().length < 2 ? (
              <div className="text-muted space-y-2 py-8 text-center text-xs">
                <BookOpen className="text-muted/60 mx-auto h-6 w-6" />
                <p className="font-medium">
                  Type at least 2 characters to search
                </p>
                <p className="text-muted/70 text-[11px]">
                  Searches titles, alternate names, and user profiles across
                  Kanon Light.
                </p>
              </div>
            ) : isLoading && visibleItems.length === 0 ? (
              <div className="space-y-2 p-2">
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className="border-border/50 bg-surface-2/40 flex h-14 animate-pulse items-center gap-3 rounded-[var(--radius-button)] border p-2"
                  >
                    <div className="bg-surface-2 h-10 w-8 rounded-[4px]" />
                    <div className="flex-1 space-y-1.5">
                      <div className="bg-surface-2 h-3.5 w-1/2 rounded" />
                      <div className="bg-surface-2 h-2.5 w-1/4 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : visibleItems.length === 0 && hasSearched ? (
              <div className="text-muted space-y-1.5 py-8 text-center text-xs">
                <p className="text-text font-semibold">
                  No {activeTab === "all" ? "results" : activeTab} found for
                  &quot;{query}&quot;
                </p>
                <p className="text-muted text-[11px]">
                  Try checking the spelling or searching with a different term.
                </p>
              </div>
            ) : (
              <>
                {/* 1. Titles Section */}
                {(activeTab === "all" || activeTab === "titles") &&
                  titleResults.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-muted flex items-center gap-1.5 px-2 py-1 font-mono text-[10px] tracking-wider uppercase">
                        <Film className="h-3 w-3" />
                        <span>Titles ({titleResults.length})</span>
                      </div>

                      {titleResults.map((title) => {
                        const itemIdx = visibleItems.findIndex(
                          (item) =>
                            item.kind === "title" && item.id === title.id
                        );
                        const isSelected = itemIdx === selectedIndex;

                        return (
                          <button
                            key={`title-${title.id}`}
                            type="button"
                            onClick={() => handleSelectTitle(title.slug)}
                            onMouseEnter={() => setSelectedIndex(itemIdx)}
                            className={cn(
                              "group focus-visible:ring-primary flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-button)] p-2 text-left transition-colors focus-visible:ring-1 focus-visible:outline-none",
                              isSelected
                                ? "bg-surface-2 text-text"
                                : "hover:bg-surface-2/60 text-text-secondary"
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <GeneratedCover
                                id={title.id}
                                title={title.title}
                                type={title.type}
                                year={title.year}
                                coverUrl={title.coverImageUrl}
                                size="xs"
                                aspectRatio="poster"
                                showTypeBadge={false}
                                showDetails={false}
                                className="h-10 w-7 shrink-0 shadow-xs"
                              />
                              <div className="min-w-0">
                                <div
                                  className={cn(
                                    "truncate text-xs font-semibold transition-colors",
                                    isSelected
                                      ? "text-primary"
                                      : "text-text group-hover:text-primary"
                                  )}
                                >
                                  {title.title}
                                </div>
                                <div className="text-muted flex items-center gap-2 text-[11px]">
                                  <span className="font-mono">
                                    {title.year || "—"}
                                  </span>
                                  {title.genres.length > 0 && (
                                    <>
                                      <span>•</span>
                                      <span className="truncate">
                                        {title.genres.slice(0, 2).join(", ")}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <TypeBadge type={title.type} size="sm" />
                              <ArrowRight
                                className={cn(
                                  "h-3.5 w-3.5 transition-all",
                                  isSelected
                                    ? "text-primary translate-x-0.5 opacity-100"
                                    : "text-muted opacity-0 group-hover:opacity-100"
                                )}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                {/* 2. People Section */}
                {(activeTab === "all" || activeTab === "people") &&
                  userResults.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <div className="text-muted flex items-center gap-1.5 px-2 py-1 font-mono text-[10px] tracking-wider uppercase">
                        <Users className="h-3 w-3" />
                        <span>People ({userResults.length})</span>
                      </div>

                      {userResults.map((user) => {
                        const itemIdx = visibleItems.findIndex(
                          (item) => item.kind === "user" && item.id === user.id
                        );
                        const isSelected = itemIdx === selectedIndex;

                        return (
                          <button
                            key={`user-${user.id}`}
                            type="button"
                            onClick={() => handleSelectUser(user.username)}
                            onMouseEnter={() => setSelectedIndex(itemIdx)}
                            className={cn(
                              "group focus-visible:ring-primary flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-button)] p-2 text-left transition-colors focus-visible:ring-1 focus-visible:outline-none",
                              isSelected
                                ? "bg-surface-2 text-text"
                                : "hover:bg-surface-2/60 text-text-secondary"
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <UserAvatar
                                username={user.username}
                                avatarColor={user.avatarColor}
                                size="default"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={cn(
                                      "truncate text-xs font-semibold transition-colors",
                                      isSelected
                                        ? "text-primary"
                                        : "text-text group-hover:text-primary"
                                    )}
                                  >
                                    {user.displayName || user.username}
                                  </span>
                                  {user.isPrivate && (
                                    <span
                                      className="border-border/80 bg-surface text-muted py-0.2 inline-flex items-center gap-1 rounded border px-1.5 font-mono text-[10px]"
                                      title="Private profile"
                                    >
                                      <Lock className="h-2.5 w-2.5" />
                                      <span>Private</span>
                                    </span>
                                  )}
                                </div>
                                <div className="text-muted flex items-center gap-2 font-mono text-[11px]">
                                  <span>@{user.username}</span>
                                  {user.followerCount > 0 && (
                                    <>
                                      <span>•</span>
                                      <span>
                                        {user.followerCount}{" "}
                                        {user.followerCount === 1
                                          ? "follower"
                                          : "followers"}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <ArrowRight
                                className={cn(
                                  "h-3.5 w-3.5 transition-all",
                                  isSelected
                                    ? "text-primary translate-x-0.5 opacity-100"
                                    : "text-muted opacity-0 group-hover:opacity-100"
                                )}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
              </>
            )}
          </div>

          {/* Footer Keyboard Hints */}
          <div className="border-border bg-surface-2/40 text-muted flex items-center justify-between border-t px-4 py-2 font-mono text-[11px]">
            <span>Navigate: ↑ ↓</span>
            <span>Select: ↵</span>
            <span>Close: Esc</span>
          </div>
        </DialogContent>
      </Dialog>
    </GlobalSearchContext.Provider>
  );
}
