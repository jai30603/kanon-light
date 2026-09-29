"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { useAccent, AccentColor } from "@/components/theme-provider";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Moon, Sun, Monitor, Palette, Check } from "lucide-react";
import { cn } from "@/lib/utils";

function subscribe() {
  return () => {};
}

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const { accent, setAccent } = useAccent();
  const isMounted = React.useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );

  const accents: { id: AccentColor; label: string; color: string }[] = [
    { id: "orange", label: "Orange (Brand)", color: "bg-brand-orange" },
    { id: "purple", label: "Purple", color: "bg-purple" },
    { id: "cyan", label: "Cyan", color: "bg-cyan" },
    { id: "amber", label: "Amber", color: "bg-amber" },
    { id: "rose", label: "Rose", color: "bg-rose" },
  ];

  if (!isMounted) {
    return (
      <div className="border-border bg-surface-2 h-9 w-9 rounded-[var(--radius-button)] border" />
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Open theme customization menu"
          className="border-border bg-surface-2 text-text-secondary hover:bg-elevated hover:text-text focus-visible:ring-primary flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-button)] border transition-colors focus-visible:ring-1 focus-visible:outline-none"
        >
          <Palette className="h-4 w-4" />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-64 space-y-4">
        {/* Color Mode */}
        <div className="space-y-2">
          <div className="text-muted font-mono text-[11px] font-semibold tracking-wider uppercase">
            Appearance Mode
          </div>
          <div className="bg-surface-2 border-border grid grid-cols-3 gap-1.5 rounded-[var(--radius-button)] border p-1">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] py-1.5 text-xs font-medium transition-colors",
                theme === "dark"
                  ? "bg-surface text-text border-border border shadow-sm"
                  : "text-text-secondary hover:text-text"
              )}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] py-1.5 text-xs font-medium transition-colors",
                theme === "light"
                  ? "bg-surface text-text border-border border shadow-sm"
                  : "text-text-secondary hover:text-text"
              )}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme("system")}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] py-1.5 text-xs font-medium transition-colors",
                theme === "system"
                  ? "bg-surface text-text border-border border shadow-sm"
                  : "text-text-secondary hover:text-text"
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
              Auto
            </button>
          </div>
        </div>

        {/* Accent Color */}
        <div className="space-y-2">
          <div className="text-muted font-mono text-[11px] font-semibold tracking-wider uppercase">
            Accent Palette
          </div>
          <div className="grid grid-cols-2 gap-2">
            {accents.map((acc) => {
              const isSelected = accent === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setAccent(acc.id)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-button)] border p-2 text-xs font-medium transition-all",
                    isSelected
                      ? "border-primary bg-primary/10 text-text ring-primary font-semibold ring-1"
                      : "border-border bg-surface-2 text-text-secondary hover:border-text-secondary/40 hover:text-text"
                  )}
                >
                  <span
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 rounded-full shadow-sm",
                      acc.color
                    )}
                  />
                  <span className="flex-1 text-left">{acc.label}</span>
                  {isSelected && <Check className="text-primary h-3.5 w-3.5" />}
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
