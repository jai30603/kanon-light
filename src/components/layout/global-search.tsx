"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Title } from "@/lib/types";
import { TypeBadge, RatingBadge } from "@/components/ui/badge";
import { Search, Sparkles, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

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
  searchItems?: Title[];
}

export function GlobalSearch({
  children,
  searchItems = [],
}: GlobalSearchProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const router = useRouter();

  const openSearch = React.useCallback(() => setOpen(true), []);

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

  const results = React.useMemo(() => {
    if (!query.trim()) {
      return searchItems.slice(0, 5); // Default trending suggestions
    }
    const q = query.toLowerCase();
    return searchItems.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.nativeTitle.toLowerCase().includes(q) ||
        t.genres.some((g) => g.toLowerCase().includes(q)) ||
        t.studiosOrAuthors.some((s) => s.toLowerCase().includes(q))
    );
  }, [query, searchItems]);

  const handleSelect = (slug: string) => {
    setOpen(false);
    setQuery("");
    router.push(`/title/${slug}`);
  };

  return (
    <GlobalSearchContext.Provider value={{ open, setOpen, openSearch }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-border bg-surface top-[25%] max-w-xl translate-y-0 overflow-hidden p-0">
          <DialogTitle className="sr-only">Quick Search</DialogTitle>
          {/* Search Input Bar */}
          <div className="border-border bg-surface-2/50 flex items-center gap-2.5 border-b px-4 py-3">
            <Search className="text-muted h-4 w-4 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search anime, manga, manhwa, authors..."
              className="text-text placeholder:text-muted flex-1 bg-transparent text-sm outline-none focus:outline-none"
              aria-label="Search anime, manga, and manhwa"
              autoFocus
            />
            <kbd className="border-border bg-surface text-muted hidden items-center rounded border px-1.5 py-0.5 font-mono text-[10px] sm:inline-flex">
              ESC
            </kbd>
          </div>

          {/* Search Results List */}
          <div className="max-h-[340px] space-y-1 overflow-y-auto p-2">
            <div className="text-muted px-2 py-1 font-mono text-[10px] tracking-wider uppercase">
              {query.trim() ? "Search Results" : "Trending & Suggested"}
            </div>

            {results.length === 0 ? (
              <div className="text-muted py-8 text-center text-xs">
                No titles matching &quot;{query}&quot; found.
              </div>
            ) : (
              results.map((title) => (
                <button
                  key={title.id}
                  type="button"
                  onClick={() => handleSelect(title.slug)}
                  className="hover:bg-surface-2 group focus-visible:ring-primary flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-button)] p-2 text-left transition-colors focus-visible:ring-1 focus-visible:outline-none"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "border-border text-muted flex h-10 w-8 shrink-0 items-center justify-center rounded-[4px] border bg-gradient-to-br text-[10px]",
                        title.coverGradient
                      )}
                    >
                      <Sparkles className="text-text-secondary h-3 w-3 opacity-60" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-text group-hover:text-primary truncate text-xs font-semibold transition-colors">
                        {title.title}
                      </div>
                      <div className="text-muted flex items-center gap-2 text-[11px]">
                        <span>{title.year}</span>
                        <span>•</span>
                        <span className="truncate">{title.genres[0]}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <TypeBadge type={title.type} size="sm" />
                    <RatingBadge score={title.score} />
                    <ArrowRight className="text-muted group-hover:text-primary h-3.5 w-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="border-border bg-surface-2/40 text-muted flex items-center justify-between border-t px-4 py-2 font-mono text-[11px]">
            <span>Navigation: ↑ ↓ to navigate</span>
            <span>↵ to select</span>
          </div>
        </DialogContent>
      </Dialog>
    </GlobalSearchContext.Provider>
  );
}
