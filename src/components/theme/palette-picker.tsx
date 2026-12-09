"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DEFAULT_PALETTE,
  PALETTE_EVENT,
  PALETTE_STORAGE_KEY,
  PALETTES,
  type PaletteId,
  readStoredPalette,
  setPalette,
} from "@/lib/palette";

function subscribe(callback: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === PALETTE_STORAGE_KEY) callback();
  };
  window.addEventListener(PALETTE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PALETTE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

/** The saved palette (server render: the default). */
export function usePalette(): [PaletteId, (id: PaletteId) => void] {
  const palette = React.useSyncExternalStore(
    subscribe,
    readStoredPalette,
    () => DEFAULT_PALETTE
  );
  return [palette, setPalette];
}

function useMounted() {
  return React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

/** Three overlapping dots in a palette's colours. */
export function PaletteSwatch({
  id,
  className,
}: {
  id: PaletteId;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-palette-swatch={id}
      className={cn("flex items-center -space-x-1.5", className)}
    >
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          className="ring-surface block size-4 rounded-full ring-2"
          style={{ backgroundColor: `var(--swatch-${n})` }}
        />
      ))}
    </span>
  );
}

const MODES = [
  { id: "dark", label: "Dark", icon: Moon },
  { id: "light", label: "Light", icon: Sun },
  { id: "system", label: "System", icon: Monitor },
] as const;

/**
 * Settings → Appearance: palette cards and the dark/light/system mode.
 * Preferences are saved in this browser only.
 */
export function AppearanceSettings() {
  const [palette, choosePalette] = usePalette();
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const activeMode = mounted ? theme : undefined;

  return (
    <div className="space-y-8">
      <section aria-labelledby="palette-heading" className="space-y-4">
        <div>
          <h3
            id="palette-heading"
            className="font-heading text-text text-lg font-bold"
          >
            Theme
          </h3>
          <p className="text-text-secondary mt-1 text-sm">
            Pick the colours for Kanon Light. The logo changes with it.
          </p>
        </div>
        <div
          role="radiogroup"
          aria-labelledby="palette-heading"
          className="grid gap-4 sm:grid-cols-3"
        >
          {PALETTES.map((p) => {
            const selected = mounted && palette === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={selected}
                data-palette-option={p.id}
                onClick={() => choosePalette(p.id)}
                className={cn(
                  "group focus-visible:ring-ring relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border text-left transition-all duration-300 focus-visible:ring-2 focus-visible:outline-none motion-safe:hover:-translate-y-1",
                  selected
                    ? "border-primary glow-soft"
                    : "border-border hover:border-border-hover"
                )}
              >
                <span
                  data-palette-swatch={p.id}
                  aria-hidden="true"
                  className="relative block h-28 overflow-hidden"
                  style={{
                    background:
                      "radial-gradient(120px 90px at 20% 20%, var(--swatch-1), transparent 70%), radial-gradient(140px 100px at 90% 30%, var(--swatch-3), transparent 70%), radial-gradient(160px 100px at 60% 120%, var(--swatch-2), transparent 70%), var(--swatch-bg)",
                  }}
                >
                  <span
                    className="absolute bottom-3 left-3 h-7 w-24 rounded-full"
                    style={{
                      backgroundImage:
                        "linear-gradient(120deg, var(--swatch-1), var(--swatch-2))",
                    }}
                  />
                </span>
                <span className="bg-surface-2 flex flex-1 flex-col gap-1 p-4">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-text font-semibold">{p.name}</span>
                    {selected && (
                      <span className="bg-primary text-primary-foreground flex size-5 items-center justify-center rounded-full">
                        <Check className="size-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </span>
                  <span className="text-text-secondary text-sm">
                    {p.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="mode-heading" className="space-y-4">
        <div>
          <h3
            id="mode-heading"
            className="font-heading text-text text-lg font-bold"
          >
            Mode
          </h3>
          <p className="text-text-secondary mt-1 text-sm">
            Every theme has a dark and a light version.
          </p>
        </div>
        <div
          role="radiogroup"
          aria-labelledby="mode-heading"
          className="glass border-glass-border inline-flex gap-1 rounded-full border p-1"
        >
          {MODES.map((m) => {
            const Icon = m.icon;
            const selected = activeMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTheme(m.id)}
                className={cn(
                  "focus-visible:ring-ring flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "text-text-secondary hover:text-text"
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {m.label}
              </button>
            );
          })}
        </div>
      </section>

      <p className="text-muted text-xs">
        Saved in this browser. Verdict colours stay the same in every theme.
      </p>
    </div>
  );
}

/** Compact palette list for the header theme popover. */
export function PaletteMenu({ onPick }: { onPick?: () => void }) {
  const [palette, choosePalette] = usePalette();
  const mounted = useMounted();
  return (
    <div role="radiogroup" aria-label="Theme colours" className="space-y-1">
      {PALETTES.map((p) => {
        const selected = mounted && palette === p.id;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => {
              choosePalette(p.id);
              onPick?.();
            }}
            className={cn(
              "focus-visible:ring-ring flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
              selected
                ? "bg-accent-soft text-text"
                : "text-text-secondary hover:bg-surface-2 hover:text-text"
            )}
          >
            <PaletteSwatch id={p.id} />
            <span className="flex-1 text-left">{p.name}</span>
            {selected && (
              <Check className="text-accent-fg size-4" aria-hidden="true" />
            )}
          </button>
        );
      })}
    </div>
  );
}
