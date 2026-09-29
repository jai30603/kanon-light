"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { MediaType } from "@/lib/types";
import { TypeBadge } from "@/components/ui/badge";
import { Search, Sparkles, ArrowRight, Loader2, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchItem {
  id: string;
  slug: string;
  type: MediaType;
  title: string;
  year: number;
  genres: string[];
}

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

const GRADIENT_PALETTES = [
  "from-purple-900/60 via-surface-2 to-background",
  "from-cyan-950/70 via-surface-2 to-background",
  "from-amber-950/70 via-surface-2 to-background",
  "from-rose-950/80 via-surface-2 to-background",
  "from-indigo-950/70 via-surface-2 to-background",
  "from-emerald-950/70 via-surface-2 to-background",
];

function getCoverGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % GRADIENT_PALETTES.length;
  return GRADIENT_PALETTES[index];
}

export function GlobalSearch({ children }: GlobalSearchProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchItem[]>([]);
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
      setResults([]);
      setHasSearched(false);
      setIsLoading(false);
      setSelectedIndex(0);
    } else {
      setIsLoading(true);
      setHasSearched(true);
    }
  };

  // Debounced API search
  React.useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&limit=10`
        );
        if (!res.ok) {
          throw new Error(`Search failed: ${res.status}`);
        }
        const data: SearchItem[] = await res.json();
        setResults(data);
        setSelectedIndex(0);
      } catch (err) {
        console.error("Global search error:", err);
        setResults([]);
        setSelectedIndex(0);
      } finally {
        setIsLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelect = (slug: string) => {
    setOpen(false);
    setQuery("");
    setResults([]);
    setHasSearched(false);
    router.push(`/title/${slug}`);
  };

  // Keyboard navigation within search dialog (Up, Down, Enter, Escape)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length > 0) {
        setSelectedIndex(
          (prev) => (prev - 1 + results.length) % results.length
        );
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results.length > 0 && results[selectedIndex]) {
        handleSelect(results[selectedIndex].slug);
      }
    }
  };

  return (
    <GlobalSearchContext.Provider value={{ open, setOpen, openSearch }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="border-border bg-surface top-[20%] max-w-xl translate-y-0 overflow-hidden p-0 shadow-2xl"
          onKeyDown={handleKeyDown}
        >
          <DialogTitle className="sr-only">Catalog Global Search</DialogTitle>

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
              placeholder="Search anime, manga, manhwa, alternative names..."
              className="text-text placeholder:text-muted flex-1 bg-transparent text-sm outline-none focus:outline-none"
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
                className="text-muted hover:text-text rounded p-0.5 text-xs transition-colors"
                aria-label="Clear search input"
              >
                Clear
              </button>
            )}
            <kbd className="border-border bg-surface text-muted hidden items-center rounded border px-1.5 py-0.5 font-mono text-[10px] sm:inline-flex">
              ESC
            </kbd>
          </div>

          {/* Search Results List */}
          <div
            ref={resultsContainerRef}
            className="max-h-[380px] space-y-1 overflow-y-auto p-2"
          >
            {/* Header / State Prompt */}
            {query.trim().length < 2 ? (
              <div className="text-muted space-y-2 py-8 text-center text-xs">
                <BookOpen className="text-muted/60 mx-auto h-6 w-6" />
                <p className="font-medium">
                  Type at least 2 characters to search
                </p>
                <p className="text-muted/70 text-[11px]">
                  Searches titles, English/native names, and alternative titles.
                </p>
              </div>
            ) : isLoading && results.length === 0 ? (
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
                  const coverGradient = getCoverGradient(
                    title.slug || title.id
                  );

                  return (
                    <button
                      key={title.id}
                      type="button"
                      onClick={() => handleSelect(title.slug)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={cn(
                        "group focus-visible:ring-primary flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-button)] p-2 text-left transition-colors focus-visible:ring-1 focus-visible:outline-none",
                        isSelected
                          ? "bg-surface-2 text-text"
                          : "hover:bg-surface-2/60 text-text-secondary"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={cn(
                            "border-border text-muted flex h-10 w-8 shrink-0 items-center justify-center rounded-[4px] border bg-gradient-to-br text-[10px]",
                            coverGradient
                          )}
                        >
                          <Sparkles className="text-text-secondary h-3 w-3 opacity-60" />
                        </div>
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
                              ? "text-primary translate-x-0.5 opacity-100"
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
