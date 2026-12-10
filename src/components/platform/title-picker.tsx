"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn } from "@/lib/utils";
import type { MediaType } from "@/lib/types";

export interface PickedTitle {
  id: string;
  slug: string;
  title: string;
  type: MediaType;
  year: number | null;
  coverImageUrl?: string | null;
}

export interface TitlePickerProps {
  value: PickedTitle[];
  onChange: (next: PickedTitle[]) => void;
  max: number;
  label: string;
  placeholder?: string;
  className?: string;
}

/**
 * Search-and-pick control for catalog titles. Uses the public /api/search
 * endpoint (rights-gated server side), debounced, keyboard friendly.
 */
export function TitlePicker({
  value,
  onChange,
  max,
  label,
  placeholder = "Search anime, manga, manhwa...",
  className,
}: TitlePickerProps) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<PickedTitle[]>([]);
  const [loading, setLoading] = React.useState(false);
  const inputId = React.useId();
  const listId = React.useId();
  const full = value.length >= max;
  const searching = query.trim().length >= 2;
  const shown = searching ? results : [];

  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(q)}&limit=8`,
          { signal: ctrl.signal }
        );
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as PickedTitle[];
        setResults(Array.isArray(data) ? data : []);
      } catch {
        if (!ctrl.signal.aborted) setResults([]);
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  const pick = (t: PickedTitle) => {
    if (full || value.some((v) => v.id === t.id)) return;
    onChange([...value, t]);
    setQuery("");
    setResults([]);
  };

  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={inputId} className="text-text text-sm font-semibold">
        {label}{" "}
        <span className="text-muted font-normal">
          ({value.length}/{max})
        </span>
      </label>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((t) => (
            <li
              key={t.id}
              className="border-border bg-surface-2 text-text flex items-center gap-2 rounded-full border py-1 pr-1 pl-3 text-sm"
            >
              <span className="max-w-[14rem] truncate">{t.title}</span>
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v.id !== t.id))}
                aria-label={`Remove ${t.title}`}
                className="text-muted hover:text-text hover:bg-elevated focus-visible:ring-ring flex h-7 w-7 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {!full && (
        <div className="relative">
          <Search
            aria-hidden="true"
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          />
          <Input
            id={inputId}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={shown.length > 0}
            aria-controls={listId}
            className="pl-9 text-base sm:text-sm"
          />
          {searching && (shown.length > 0 || loading) && (
            <ul
              id={listId}
              role="listbox"
              className="border-border bg-elevated absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border p-1 shadow-[var(--shadow-overlay)]"
            >
              {loading && shown.length === 0 && (
                <li className="text-muted px-3 py-2 text-sm">Searching...</li>
              )}
              {shown.map((t) => {
                const taken = value.some((v) => v.id === t.id);
                return (
                  <li key={t.id} role="option" aria-selected={taken}>
                    <button
                      type="button"
                      disabled={taken}
                      onClick={() => pick(t)}
                      className="hover:bg-surface-2 focus-visible:ring-ring flex w-full items-center gap-3 rounded-lg p-2 text-left focus:outline-none focus-visible:ring-2 disabled:opacity-50"
                    >
                      <GeneratedCover
                        id={t.id}
                        title={t.title}
                        type={t.type}
                        coverUrl={t.coverImageUrl}
                        size="xs"
                      />
                      <span className="min-w-0">
                        <span className="text-text block truncate text-sm font-semibold">
                          {t.title}
                        </span>
                        <span className="text-muted text-xs capitalize">
                          {[t.type, t.year].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
