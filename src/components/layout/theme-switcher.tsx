"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Moon, Sun, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";

function subscribe() {
  return () => {};
}

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const isMounted = React.useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );

  if (!isMounted) {
    return (
      <div className="border-border bg-surface-2 h-9 w-9 rounded-[var(--radius-button)] border" />
    );
  }

  const isDark = theme === "dark";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Toggle color theme (Dark / Light)"
          className="border-border bg-surface-2 text-text-secondary hover:bg-elevated hover:text-text focus-visible:ring-primary flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-button)] border transition-colors focus-visible:ring-1 focus-visible:outline-none"
        >
          {isDark ? (
            <Moon className="h-4 w-4" />
          ) : (
            <Sun className="text-brand-orange h-4 w-4" />
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-48 space-y-2 p-2">
        <div className="text-muted px-1.5 pt-1 font-mono text-[10px] font-semibold tracking-wider uppercase">
          Theme Mode
        </div>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={cn(
              "flex w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius-button)] px-2.5 py-1.5 text-xs font-medium transition-colors",
              theme === "dark"
                ? "border-border bg-surface text-primary border font-semibold shadow-xs"
                : "text-text-secondary hover:bg-surface-2 hover:text-text"
            )}
          >
            <Moon className="h-3.5 w-3.5" />
            <span>Dark Theme</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={cn(
              "flex w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius-button)] px-2.5 py-1.5 text-xs font-medium transition-colors",
              theme === "light"
                ? "border-border bg-surface text-primary border font-semibold shadow-xs"
                : "text-text-secondary hover:bg-surface-2 hover:text-text"
            )}
          >
            <Sun className="text-brand-orange h-3.5 w-3.5" />
            <span>Light Theme</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme("system")}
            className={cn(
              "flex w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius-button)] px-2.5 py-1.5 text-xs font-medium transition-colors",
              theme === "system"
                ? "border-border bg-surface text-primary border font-semibold shadow-xs"
                : "text-text-secondary hover:bg-surface-2 hover:text-text"
            )}
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>System Default</span>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
