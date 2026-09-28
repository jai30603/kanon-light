import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Header() {
  return (
    <header className="border-border bg-surface/90 sticky top-0 z-50 w-full border-b backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="text-text hover:text-primary flex items-center gap-2 font-bold tracking-tight transition-colors"
          >
            <div className="bg-primary/15 border-primary/30 text-primary flex h-7 w-7 items-center justify-center rounded-[var(--radius-button)] border">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="text-base tracking-wider uppercase">
              Kanon Light
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <span className="border-border bg-surface-2 text-text-secondary inline-flex items-center gap-1.5 rounded-[var(--radius-button)] border px-2.5 py-1 text-xs font-medium">
            <span className="bg-cyan h-1.5 w-1.5 animate-pulse rounded-full" />
            Phase 0: Setup
          </span>
        </div>
      </div>
    </header>
  );
}
