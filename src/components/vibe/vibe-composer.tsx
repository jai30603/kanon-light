"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { clearVibeAction, setVibeAction } from "@/features/vibe/actions";
import { VIBE_HOURS, VIBE_MOODS, type VibeMood } from "@/features/vibe/moods";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TitlePicker,
  type PickedTitle,
} from "@/components/platform/title-picker";
import { cn } from "@/lib/utils";

export interface VibeComposerProps {
  current: {
    mood: string;
    note: string | null;
    areaLabel: string | null;
    title: PickedTitle | null;
  } | null;
}

export function VibeComposer({ current }: VibeComposerProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [mood, setMood] = React.useState<VibeMood | null>(
    (current?.mood as VibeMood) ?? null
  );
  const [note, setNote] = React.useState(current?.note ?? "");
  const [titles, setTitles] = React.useState<PickedTitle[]>(
    current?.title ? [current.title] : []
  );
  const [shareArea, setShareArea] = React.useState(Boolean(current?.areaLabel));
  const [area, setArea] = React.useState(current?.areaLabel ?? "");
  const [pending, setPending] = React.useState(false);
  const noteId = React.useId();
  const areaId = React.useId();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!mood) return;
    requireAuth(async () => {
      setPending(true);
      const res = await setVibeAction({
        mood,
        note,
        titleId: titles[0]?.id ?? null,
        areaLabel: shareArea ? area : null,
      });
      setPending(false);
      if (!res.success) {
        toast({ title: res.error || "Couldn't set your vibe", type: "danger" });
        return;
      }
      toast({ title: "Vibe set", type: "success" });
      router.refresh();
    });
  }

  async function clear() {
    setPending(true);
    const res = await clearVibeAction();
    setPending(false);
    if (!res.success) {
      toast({ title: res.error || "Couldn't clear", type: "danger" });
      return;
    }
    setMood(null);
    setNote("");
    setTitles([]);
    setArea("");
    setShareArea(false);
    router.refresh();
  }

  return (
    <form
      onSubmit={submit}
      className="glass space-y-5 rounded-[var(--radius-card)] border p-5"
      aria-label="Set your vibe"
    >
      <div>
        <h2 className="font-heading text-text text-lg font-bold">
          What&apos;s your vibe right now?
        </h2>
        <p className="text-muted text-xs">
          It disappears after {VIBE_HOURS} hours.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Mood"
        className="grid grid-cols-3 gap-2 sm:grid-cols-6"
      >
        {VIBE_MOODS.map((m) => (
          <button
            key={m.key}
            type="button"
            role="radio"
            aria-checked={mood === m.key}
            onClick={() => setMood(m.key)}
            className={cn(
              "focus-visible:ring-ring flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-xl border text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2",
              mood === m.key
                ? "border-primary bg-accent-soft text-accent-fg"
                : "border-border bg-surface-2 text-text-secondary hover:border-border-hover hover:text-text"
            )}
          >
            <span aria-hidden="true" className="text-2xl">
              {m.emoji}
            </span>
            {m.label}
          </button>
        ))}
      </div>

      <TitlePicker
        value={titles}
        onChange={setTitles}
        max={1}
        label="Watching or reading (optional)"
      />

      <div className="space-y-2">
        <label htmlFor={noteId} className="text-text text-sm font-semibold">
          Note (optional)
        </label>
        <Input
          id={noteId}
          value={note}
          maxLength={80}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Episode 7 just broke me"
          className="text-base sm:text-sm"
        />
      </div>

      <div className="space-y-2">
        <label className="text-text flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={shareArea}
            onChange={(e) => setShareArea(e.target.checked)}
            className="accent-primary h-4 w-4"
          />
          <MapPin aria-hidden="true" className="text-muted h-4 w-4" />
          Show an approximate area
        </label>
        {shareArea && (
          <>
            <label htmlFor={areaId} className="sr-only">
              Area
            </label>
            <Input
              id={areaId}
              value={area}
              maxLength={40}
              onChange={(e) => setArea(e.target.value)}
              placeholder="A city or region, like Mumbai"
              className="text-base sm:text-sm"
            />
            <p className="text-muted text-xs">
              Off by default. Type a city or region only, never an address.
            </p>
          </>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        {current && (
          <Button
            type="button"
            variant="ghost"
            className="rounded-full"
            disabled={pending}
            onClick={clear}
          >
            Clear my vibe
          </Button>
        )}
        <Button
          type="submit"
          className="rounded-full"
          disabled={!mood || pending}
        >
          {pending ? "Saving..." : current ? "Update vibe" : "Set vibe"}
        </Button>
      </div>
    </form>
  );
}
