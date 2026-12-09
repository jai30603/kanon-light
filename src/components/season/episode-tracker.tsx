"use client";

import * as React from "react";
import Link from "next/link";
import { Check, MessageSquare, PlayCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { toggleEpisodeCheckinAction } from "@/features/season/actions";
import type { EpisodeStat } from "@/features/season/queries";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export interface EpisodeTrackerProps {
  titleId: string;
  slug: string;
  totalEpisodes: number | null;
  viewerProgress: number | null;
  stats: EpisodeStat[];
}

/** Episodes to show: all of a short series, else a window around progress. */
export function episodeWindow(
  total: number | null,
  progress: number,
  maxActive: number
): { from: number; to: number } {
  if (total && total <= 60) return { from: 1, to: total };
  const upper = total ?? Math.max(12, maxActive + 1, progress + 1);
  const from = Math.max(1, Math.min(progress - 11, upper - 23));
  return { from, to: Math.min(upper, from + 23) };
}

export function EpisodeTracker({
  titleId,
  slug,
  totalEpisodes,
  viewerProgress,
  stats,
}: EpisodeTrackerProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [byEp, setByEp] = React.useState(
    () => new Map(stats.map((s) => [s.episode, s]))
  );
  const [pending, setPending] = React.useState<number | null>(null);

  const progress = viewerProgress ?? 0;
  const maxActive = stats.reduce((m, s) => Math.max(m, s.episode), 0);
  const { from, to } = episodeWindow(totalEpisodes, progress, maxActive);
  const episodes = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const nextUp = Math.min(progress + 1, totalEpisodes ?? progress + 1);
  const discussed = [...byEp.values()]
    .filter((s) => s.comments > 0)
    .slice(-6)
    .reverse();

  function toggle(ep: number) {
    requireAuth(async () => {
      setPending(ep);
      const prev = byEp.get(ep);
      const optimistic = new Map(byEp);
      const wasChecked = Boolean(prev?.viewerChecked);
      optimistic.set(ep, {
        episode: ep,
        checkins: Math.max(0, (prev?.checkins ?? 0) + (wasChecked ? -1 : 1)),
        viewerChecked: !wasChecked,
        comments: prev?.comments ?? 0,
      });
      setByEp(optimistic);
      try {
        const res = await toggleEpisodeCheckinAction({ titleId, episode: ep });
        if (!res.success) {
          setByEp(byEp);
          toast({ title: res.error || "Couldn't check in", type: "danger" });
          return;
        }
        if (res.data?.checked) {
          toast({ title: `Checked in episode ${ep}`, type: "success" });
        }
        router.refresh();
      } finally {
        setPending(null);
      }
    });
  }

  return (
    <section
      aria-labelledby="episode-tracker-heading"
      className="glass space-y-4 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PlayCircle aria-hidden="true" className="text-accent-fg h-4 w-4" />
          <h2
            id="episode-tracker-heading"
            className="font-heading text-text text-base font-bold"
          >
            Episode check-ins
          </h2>
        </div>
        <Link
          href={`/title/${slug}/episode/${Math.max(1, nextUp)}`}
          className="text-accent-fg inline-flex min-h-11 items-center gap-1 text-xs font-semibold hover:underline sm:min-h-0"
        >
          <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
          Discuss episode {Math.max(1, nextUp)}
        </Link>
      </div>
      <p className="text-text-secondary text-xs">
        Tap an episode when you&apos;ve watched it. Your library progress moves
        with you.
      </p>
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
        {episodes.map((ep) => {
          const s = byEp.get(ep);
          const checked = Boolean(s?.viewerChecked);
          return (
            <li key={ep}>
              <button
                type="button"
                onClick={() => toggle(ep)}
                disabled={pending === ep}
                aria-pressed={checked}
                aria-label={`Episode ${ep}${checked ? ", checked in" : ""}${s?.checkins ? `, ${s.checkins} watched` : ""}`}
                className={cn(
                  "focus-visible:ring-ring flex min-h-14 w-full flex-col items-center justify-center rounded-xl border text-sm font-bold transition-all focus:outline-none focus-visible:ring-2 disabled:opacity-60",
                  checked
                    ? "bg-primary text-primary-foreground border-primary"
                    : ep <= progress
                      ? "bg-accent-soft text-accent-fg border-border-hover"
                      : "bg-surface-2 text-text border-border hover:border-border-hover"
                )}
              >
                <span className="flex items-center gap-1 tabular-nums">
                  {checked && (
                    <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  {ep}
                </span>
                {s?.checkins ? (
                  <span
                    className={cn(
                      "text-[10px] font-medium tabular-nums",
                      checked ? "opacity-80" : "text-muted"
                    )}
                  >
                    {s.checkins} watched
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      {discussed.length > 0 && (
        <div className="border-border flex flex-wrap items-center gap-2 border-t pt-3">
          <span className="text-muted text-xs font-semibold">
            Talking about:
          </span>
          {discussed.map((s) => (
            <Link
              key={s.episode}
              href={`/title/${slug}/episode/${s.episode}`}
              className="border-border-strong hover:border-border-hover text-text-soft focus-visible:ring-ring inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-semibold focus:outline-none focus-visible:ring-2"
            >
              Ep {s.episode}
              <span className="text-muted tabular-nums">· {s.comments}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
