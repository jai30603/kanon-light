"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Eye, MessageSquare, Undo2 } from "lucide-react";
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
  /** Section id for the page's section tabs. */
  id?: string;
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

/** The viewer's watched count: library progress or the last checked-in episode. */
export function watchedUpTo(
  progress: number | null,
  stats: Pick<EpisodeStat, "episode" | "viewerChecked">[]
): number {
  const lastChecked = stats.reduce(
    (m, s) => (s.viewerChecked ? Math.max(m, s.episode) : m),
    0
  );
  return Math.max(progress ?? 0, lastChecked);
}

/** The episode with the most of `key`, ties to the earliest; null if all zero. */
export function topEpisode(
  stats: EpisodeStat[],
  key: "comments" | "checkins"
): EpisodeStat | null {
  let best: EpisodeStat | null = null;
  for (const s of stats) {
    if (s[key] > 0 && (!best || s[key] > best[key])) best = s;
  }
  return best;
}

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

export function EpisodeTracker({
  titleId,
  slug,
  totalEpisodes,
  viewerProgress,
  stats,
  id = "episodes",
}: EpisodeTrackerProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth, isAuthenticated } = useRequireAuth();
  const [byEp, setByEp] = React.useState(
    () => new Map(stats.map((s) => [s.episode, s]))
  );
  const [pending, setPending] = React.useState(false);

  const list = [...byEp.values()];
  const watched = watchedUpTo(viewerProgress, list);
  const maxActive = list.reduce((m, s) => Math.max(m, s.episode), 0);
  const { from, to } = episodeWindow(totalEpisodes, watched, maxActive);
  const episodes = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const finished = totalEpisodes !== null && watched >= totalEpisodes;
  const next = finished ? null : watched + 1;
  const lastChecked = list.reduce(
    (m, s) => (s.viewerChecked ? Math.max(m, s.episode) : m),
    0
  );
  const hot = topEpisode(list, "comments");
  const mostWatched = topEpisode(list, "checkins");
  const percent = totalEpisodes
    ? Math.min(100, Math.round((watched / totalEpisodes) * 100))
    : 0;

  function toggle(ep: number) {
    requireAuth(async () => {
      if (pending) return;
      setPending(true);
      const before = byEp;
      const prev = byEp.get(ep);
      const wasChecked = Boolean(prev?.viewerChecked);
      const optimistic = new Map(byEp);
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
          setByEp(before);
          toast({ title: res.error || "Couldn't check in", type: "danger" });
          return;
        }
        toast({
          title: res.data?.checked
            ? `Episode ${ep} marked as watched`
            : `Episode ${ep} unmarked`,
          type: "success",
        });
        router.refresh();
      } finally {
        setPending(false);
      }
    });
  }

  const highlights: Array<{
    key: string;
    label: string;
    ep: number;
    detail: string;
    tone: "violet" | "muted" | "accent";
  }> = [];
  if (hot) {
    highlights.push({
      key: "hot",
      label: "Hot discussion",
      ep: hot.episode,
      detail: plural(hot.comments, "comment", "comments"),
      tone: "violet",
    });
  }
  if (mostWatched) {
    highlights.push({
      key: "watched",
      label: "Most watched",
      ep: mostWatched.episode,
      detail: plural(mostWatched.checkins, "check-in", "check-ins"),
      tone: "muted",
    });
  }
  if (next) {
    highlights.push({
      key: "next",
      label: isAuthenticated && watched > 0 ? "Up next for you" : "Start here",
      ep: next,
      detail: "Open the discussion",
      tone: "accent",
    });
  }

  return (
    <section
      id={id}
      aria-labelledby="episode-tracker-heading"
      className="glass scroll-mt-32 space-y-4 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="episode-tracker-heading"
            className="font-heading text-text text-lg font-bold"
          >
            Episodes
          </h2>
          <p className="text-text-secondary text-xs tabular-nums">
            {isAuthenticated
              ? finished
                ? `You've watched all ${totalEpisodes}`
                : `You've watched ${watched}${totalEpisodes ? ` of ${totalEpisodes}` : ""}`
              : `${totalEpisodes ? `${totalEpisodes} episodes · ` : ""}tap a number to open its discussion`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastChecked > 0 && (
            <button
              type="button"
              onClick={() => toggle(lastChecked)}
              disabled={pending}
              className="text-text-secondary hover:text-text focus-visible:ring-ring inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-medium focus:outline-none focus-visible:ring-2 disabled:opacity-60"
            >
              <Undo2 aria-hidden="true" className="h-3.5 w-3.5" />
              Undo ep {lastChecked}
            </button>
          )}
          {next && (
            <button
              type="button"
              onClick={() => toggle(next)}
              disabled={pending}
              className="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 disabled:opacity-60"
            >
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Mark episode {next} watched
            </button>
          )}
        </div>
      </div>

      {totalEpisodes ? (
        <div
          role="progressbar"
          aria-label="Episodes watched"
          aria-valuemin={0}
          aria-valuemax={totalEpisodes}
          aria-valuenow={Math.min(watched, totalEpisodes)}
          className="bg-surface-2 h-1.5 overflow-hidden rounded-full"
        >
          <div
            className="bg-primary h-full rounded-full transition-[width]"
            style={{ width: `${percent}%` }}
          />
        </div>
      ) : null}

      <ol aria-label="Episode discussions" className="flex flex-wrap gap-1.5">
        {episodes.map((ep) => {
          const s = byEp.get(ep);
          const done = ep <= watched;
          const isNext = ep === next;
          const talk = (s?.comments ?? 0) > 0;
          return (
            <li key={ep} className="shrink-0">
              <Link
                href={`/title/${slug}/episode/${ep}`}
                title={`Episode ${ep}${s?.checkins ? ` · ${plural(s.checkins, "check-in", "check-ins")}` : ""}${talk ? ` · ${plural(s!.comments, "comment", "comments")}` : ""}`}
                aria-label={`Episode ${ep} discussion${done ? ", watched" : ""}${talk ? `, ${plural(s!.comments, "comment", "comments")}` : ""}`}
                className={cn(
                  "focus-visible:ring-ring relative grid h-9 w-9 place-items-center rounded-lg border text-xs font-bold tabular-nums transition-colors focus:outline-none focus-visible:ring-2",
                  done
                    ? "bg-accent-soft text-accent-fg border-primary/40"
                    : isNext
                      ? "border-primary text-text border-2"
                      : "bg-surface-2 text-text-secondary border-border hover:border-border-hover"
                )}
              >
                {ep}
                {talk && (
                  <span
                    aria-hidden="true"
                    className="bg-violet ring-surface absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full ring-2"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ol>

      {highlights.length > 0 && (
        <ul className="grid grid-cols-3 gap-3">
          {highlights.map((h) => (
            <li key={h.key}>
              <Link
                href={`/title/${slug}/episode/${h.ep}`}
                className="bg-surface-2/80 border-border hover:border-border-hover focus-visible:ring-ring block h-full rounded-xl border p-3 transition-colors focus:outline-none focus-visible:ring-2"
              >
                <span className="text-muted block text-[11px]">{h.label}</span>
                <span className="text-text block text-sm font-semibold">
                  Episode {h.ep}
                </span>
                <span
                  className={cn(
                    "mt-1 inline-flex items-center gap-1 text-[11px]",
                    h.tone === "violet" && "text-violet-fg",
                    h.tone === "muted" && "text-text-secondary",
                    h.tone === "accent" && "text-accent-fg"
                  )}
                >
                  {h.tone === "violet" && (
                    <MessageSquare aria-hidden="true" className="h-3 w-3" />
                  )}
                  {h.tone === "muted" && (
                    <Eye aria-hidden="true" className="h-3 w-3" />
                  )}
                  {h.detail}
                  {h.tone === "accent" && " →"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
