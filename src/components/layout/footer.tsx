import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-border bg-surface border-t py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex items-center gap-2">
            <div className="bg-primary/15 border-primary/30 text-primary flex h-6 w-6 items-center justify-center rounded-[var(--radius-button)] border">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <span className="font-heading text-text text-xs font-bold tracking-wider uppercase">
              Kanon Light
            </span>
            <span className="text-muted text-xs">
              — Social anime, manga & manhwa platform
            </span>
          </div>

          <div className="text-text-secondary flex flex-col items-center gap-4 text-xs md:flex-row md:gap-6">
            <span className="text-muted text-[11px]">
              Data via Jikan / MyAnimeList (dev only)
            </span>
            <div className="flex items-center gap-4">
              <Link
                href="#"
                className="hover:text-primary transition-colors focus:outline-none"
              >
                Privacy
              </Link>
              <Link
                href="#"
                className="hover:text-primary transition-colors focus:outline-none"
              >
                Terms
              </Link>
              <span className="text-muted font-mono text-[11px]">
                Phase 3 Catalog
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
