"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { MediaType } from "@/lib/types";
import { TypeBadge } from "@/components/ui/badge";
import {
  Search,
  ArrowRight,
  Loader2,
  BookOpen,
  Clock,
  FolderHeart,
  Users,
} from "lucide-react";
import { usePlatformFeatures } from "@/components/ui/covers-context";
import { useRequireAuth } from "@/components/auth/require-auth-context";
import {
  addRecentSearch,
  readRecentSearches,
  writeRecentSearches,
} from "@/features/search/recent";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn } from "@/lib/utils";
import { logger } from "@/lib/logger";

export interface SearchItem {
  id: string;
  slug: string;
  type: MediaType;
  title: string;
  year: number;
  genres: string[];
  coverImageUrl?: string | null;
}

/** Search dialog tabs (switch `unifiedSearch`). Titles is the only tab when it is off. */
export type SearchTab = "titles" | "collections" | "people";

/** A non-title result row: a collection or a person. */
export interface SearchLinkItem {
  id: string;
  href: string;
  label: string;
  sub: string;
}

/** Tabs shown for a viewer. People needs a signed-in user (the API returns nothing for guests). */
export function getSearchTabs(
  unifiedSearch: boolean,
  isAuthenticated: boolean
): SearchTab[] {
  if (!unifiedSearch) return ["titles"];
  return isAuthenticated
    ? ["titles", "collections", "people"]
    : ["titles", "collections"];
}

const TAB_META: Record<SearchTab, { label: string; icon: typeof Search }> = {
  titles: { label: "Titles", icon: BookOpen },
  collections: { label: "Collections", icon: FolderHeart },
  people: { label: "People", icon: Users },
};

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
  const [results, setResults] = React.useState<SearchItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [hasSearched, setHasSearched] = React.useState(false);
  const { unifiedSearch } = usePlatformFeatures();
  const { isAuthenticated } = useRequireAuth();
  const tabs = getSearchTabs(unifiedSearch, isAuthenticated);
  const [tabState, setTab] = React.useState<SearchTab>("titles");
  const tab: SearchTab = tabs.includes(tabState) ? tabState : "titles";
  const [linkResults, setLinkResults] = React.useState<SearchLinkItem[]>([]);
  // Recent searches live in this browser only. Read while the dialog is
  // open (never on the server, where it is always closed); bump the version
  // after a write to re-read.
  const [recentVersion, setRecentVersion] = React.useState(0);
  const recent = React.useMemo(
    () => (open && unifiedSearch ? readRecentSearches() : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, unifiedSearch, recentVersion]
  );
  const setRecent = (list: string[]) => {
    writeRecentSearches(list);
    setRecentVersion((v) => v + 1);
  };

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
      setResults([]);
      setHasSearched(false);
      setIsLoading(false);
      setSelectedIndex(0);
    } else {
      setIsLoading(true);
      setHasSearched(true);
    }
  };

  // Debounced API search for titles
  React.useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      const q = encodeURIComponent(trimmed);
      try {
        if (tab === "titles") {
          const res = await fetch(`/api/search?q=${q}&limit=10`);
          if (!res.ok) throw new Error(`Search failed: ${res.status}`);
          const data: SearchItem[] = await res.json();
          setResults(data);
        } else if (tab === "collections") {
          const res = await fetch(`/api/search/collections?q=${q}`);
          if (!res.ok) throw new Error(`Search failed: ${res.status}`);
          const data: {
            id: string;
            name: string;
            itemCount: number;
            ownerUsername: string;
          }[] = await res.json();
          setLinkResults(
            data.map((c) => ({
              id: c.id,
              href: `/collections/${c.id}`,
              label: c.name,
              sub: `${c.itemCount} titles · @${c.ownerUsername}`,
            }))
          );
        } else {
          const res = await fetch(`/api/search/users?q=${q}&limit=8`);
          if (!res.ok) throw new Error(`Search failed: ${res.status}`);
          const data: {
            id: string;
            username: string;
            displayName: string | null;
          }[] = await res.json();
          setLinkResults(
            data.map((u) => ({
              id: u.id,
              href: `/u/${u.username}`,
              label: u.displayName || u.username,
              sub: `@${u.username}`,
            }))
          );
        }
        setSelectedIndex(0);
      } catch (err) {
        logger.error("Global search error", err);
        setResults([]);
        setLinkResults([]);
        setSelectedIndex(0);
      } finally {
        setIsLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, tab]);

  const rememberQuery = () => {
    if (!unifiedSearch) return;
    setRecent(addRecentSearch(readRecentSearches(), query));
  };

  const switchTab = (next: SearchTab) => {
    if (next === tab) return;
    setTab(next);
    setSelectedIndex(0);
    if (query.trim().length >= 2) setIsLoading(true);
  };

  const navigateTo = (href: string) => {
    rememberQuery();
    setOpen(false);
    setQuery("");
    setResults([]);
    setLinkResults([]);
    setHasSearched(false);
    router.push(href);
  };

  const activeCount = tab === "titles" ? results.length : linkResults.length;

  const handleSelect = (slug: string) => navigateTo(`/title/${slug}`);

  // Keyboard navigation within search dialog (Up, Down, Enter, Escape)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (activeCount > 0) {
        setSelectedIndex((prev) => (prev + 1) % activeCount);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (activeCount > 0) {
        setSelectedIndex((prev) => (prev - 1 + activeCount) % activeCount);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (tab === "titles" && results[selectedIndex]) {
        handleSelect(results[selectedIndex].slug);
      } else if (tab !== "titles" && linkResults[selectedIndex]) {
        navigateTo(linkResults[selectedIndex].href);
      }
    }
  };

  return (
    <GlobalSearchContext.Provider value={{ open, setOpen, openSearch }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="border-border bg-elevated top-[15%] w-[calc(100%-2rem)] max-w-xl translate-y-0 overflow-hidden rounded-[var(--radius-card)] p-0 shadow-2xl sm:top-[20%] sm:w-full"
          onKeyDown={handleKeyDown}
        >
          <DialogTitle className="sr-only">Catalog Global Search</DialogTitle>

          {/* Search Input Bar */}
          <div className="border-border bg-surface-2/50 flex items-center gap-2.5 border-b px-4 py-3">
            {isLoading ? (
              <Loader2 className="text-accent-fg h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <Search className="text-muted h-4 w-4 shrink-0" />
            )}
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="Search anime, manga, manhwa, alternative names..."
              className="text-text placeholder:text-muted flex-1 bg-transparent text-base outline-none focus:outline-none md:text-sm"
              aria-label="Search anime, manga, and manhwa"
              autoFocus
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  handleInputChange("");
                  inputRef.current?.focus();
                }}
                className="text-muted hover:text-text cursor-pointer rounded-full p-1 text-xs transition-colors"
                aria-label="Clear search input"
              >
                Clear
              </button>
            )}
            <kbd className="border-border bg-surface text-muted hidden items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] sm:inline-flex">
              ESC
            </kbd>
          </div>

          {tabs.length > 1 && (
            <div
              role="tablist"
              aria-label="Search in"
              className="border-border flex gap-1 border-b px-3 py-2"
            >
              {tabs.map((t) => {
                const Icon = TAB_META[t].icon;
                const active = t === tab;
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => switchTab(t)}
                    className={cn(
                      "focus-visible:ring-ring inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-text-secondary hover:bg-surface-2 hover:text-text"
                    )}
                  >
                    <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                    {TAB_META[t].label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Search Results List */}
          <div
            ref={resultsContainerRef}
            className="max-h-[380px] space-y-1 overflow-y-auto p-2"
          >
            {/* Header / State Prompt */}
            {query.trim().length < 2 && unifiedSearch && recent.length > 0 ? (
              <div className="space-y-1">
                <div className="text-muted flex items-center justify-between px-2 py-1 font-mono text-[10px] tracking-wider uppercase">
                  <span>Recent searches</span>
                  <button
                    type="button"
                    onClick={() => setRecent([])}
                    className="hover:text-text focus-visible:ring-ring cursor-pointer rounded px-1 normal-case focus:outline-none focus-visible:ring-1"
                  >
                    Clear
                  </button>
                </div>
                {recent.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      handleInputChange(r);
                      inputRef.current?.focus();
                    }}
                    className="text-text-secondary hover:bg-surface-2/60 hover:text-text focus-visible:ring-ring flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 text-left text-xs focus:outline-none focus-visible:ring-1"
                  >
                    <Clock
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0"
                    />
                    <span className="truncate">{r}</span>
                  </button>
                ))}
              </div>
            ) : query.trim().length < 2 ? (
              <div className="text-muted space-y-2 py-8 text-center text-xs">
                <BookOpen className="text-muted/60 mx-auto h-6 w-6" />
                <p className="font-medium">
                  Type at least 2 characters to search
                </p>
                <p className="text-muted/70 text-[11px]">
                  Searches titles, English/native names, and alternative titles.
                </p>
              </div>
            ) : tab !== "titles" ? (
              isLoading && linkResults.length === 0 ? (
                <div className="text-muted flex items-center justify-center gap-2 py-8 text-xs">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching…
                </div>
              ) : linkResults.length === 0 ? (
                <div className="text-muted space-y-1.5 py-8 text-center text-xs">
                  <p className="text-text font-semibold">
                    No {TAB_META[tab].label.toLowerCase()} found for &quot;
                    {query}&quot;
                  </p>
                </div>
              ) : (
                <>
                  <div className="text-muted px-2 py-1 font-mono text-[10px] tracking-wider uppercase">
                    {TAB_META[tab].label} ({linkResults.length})
                  </div>
                  {linkResults.map((item, idx) => {
                    const isSelected = idx === selectedIndex;
                    const Icon = TAB_META[tab].icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.href)}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={cn(
                          "group focus-visible:ring-ring flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-left transition-colors focus-visible:ring-1 focus-visible:outline-none",
                          isSelected
                            ? "bg-surface-2 text-text"
                            : "hover:bg-surface-2/60 text-text-secondary"
                        )}
                      >
                        <span className="bg-accent-soft text-accent-fg flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
                          <Icon aria-hidden="true" className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span
                            className={cn(
                              "block truncate text-xs font-semibold",
                              isSelected ? "text-accent-fg" : "text-text"
                            )}
                          >
                            {item.label}
                          </span>
                          <span className="text-muted block truncate text-[11px]">
                            {item.sub}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </>
              )
            ) : isLoading && results.length === 0 ? (
              <div className="space-y-2 p-2">
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className="border-border/50 bg-surface-2/40 flex h-14 animate-pulse items-center gap-3 rounded-xl border p-2"
                  >
                    <div className="bg-surface-2 h-10 w-8 rounded-lg" />
                    <div className="flex-1 space-y-1.5">
                      <div className="bg-surface-2 h-3.5 w-1/2 rounded-full" />
                      <div className="bg-surface-2 h-2.5 w-1/4 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : results.length === 0 && hasSearched ? (
              <div className="text-muted space-y-1.5 py-8 text-center text-xs">
                <p className="text-text font-semibold">
                  No titles found for &quot;{query}&quot;
                </p>
                <p className="text-muted text-[11px]">
                  Try a different search term or explore our full catalog.
                </p>
              </div>
            ) : (
              <>
                <div className="text-muted px-2 py-1 font-mono text-[10px] tracking-wider uppercase">
                  Search Results ({results.length})
                </div>

                {results.map((title, idx) => {
                  const isSelected = idx === selectedIndex;

                  return (
                    <button
                      key={title.id}
                      type="button"
                      onClick={() => handleSelect(title.slug)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={cn(
                        "group focus-visible:ring-ring flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl p-2 text-left transition-colors focus-visible:ring-1 focus-visible:outline-none",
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
                                ? "text-accent-fg"
                                : "text-text group-hover:text-accent-fg"
                            )}
                          >
                            {title.title}
                          </div>
                          <div className="text-muted flex items-center gap-2 text-[11px]">
                            <span className="font-mono">{title.year}</span>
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
                              ? "text-accent-fg translate-x-0.5 opacity-100"
                              : "text-muted opacity-0 group-hover:opacity-100"
                          )}
                        />
                      </div>
                    </button>
                  );
                })}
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
