"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Clock, Crown, Star, Trash2 } from "lucide-react";
import type { ArenaOption, ArenaPoll } from "@/features/arena/map";
import {
  removeArenaPollAction,
  toggleArenaFeaturedAction,
  voteArenaPollAction,
} from "@/features/arena/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/avatar";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn, formatRelativeTime } from "@/lib/utils";
import { timeLeftLabel } from "./time-left";

export interface PollCardProps {
  poll: ArenaPoll;
  viewerIsAdmin: boolean;
  /** Bigger layout for the featured poll. */
  hero?: boolean;
}

function leaderId(options: ArenaOption[]): string | null {
  let best: ArenaOption | null = null;
  let tie = false;
  for (const o of options) {
    if (o.votes === null) return null;
    if (!best || o.votes > (best.votes ?? 0)) {
      best = o;
      tie = false;
    } else if (o.votes === best.votes) tie = true;
  }
  return best && !tie && (best.votes ?? 0) > 0 ? best.id : null;
}

export function PollCard({ poll, viewerIsAdmin, hero = false }: PollCardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [pending, setPending] = React.useState<string | null>(null);
  const [now] = React.useState(() => Date.now());
  const open = !poll.hasEnded;
  const leader = leaderId(poll.options);

  function vote(optionId: string) {
    if (!open || optionId === poll.viewerOptionId) return;
    requireAuth(async () => {
      setPending(optionId);
      const res = await voteArenaPollAction({ pollId: poll.id, optionId });
      setPending(null);
      if (!res.success) {
        toast({ title: res.error || "Couldn't vote", type: "danger" });
        return;
      }
      router.refresh();
    });
  }

  async function remove() {
    if (!window.confirm("Remove this poll? Its votes go with it.")) return;
    const res = await removeArenaPollAction({ pollId: poll.id });
    if (!res.success) {
      toast({ title: res.error || "Couldn't remove", type: "danger" });
      return;
    }
    toast({ title: "Poll removed", type: "success" });
    router.refresh();
  }

  async function feature() {
    const res = await toggleArenaFeaturedAction({ pollId: poll.id });
    if (!res.success) {
      toast({ title: res.error || "Couldn't update", type: "danger" });
      return;
    }
    router.refresh();
  }

  const isVersus = poll.kind === "titles" && poll.options.length === 2;

  return (
    <article
      className={cn(
        "glass relative overflow-hidden rounded-[var(--radius-card)] border p-4 sm:p-5",
        hero && "sm:p-7"
      )}
      aria-label={poll.question}
    >
      {hero && (
        <div
          aria-hidden="true"
          className="bg-gradient-brand pointer-events-none absolute -top-24 -left-24 h-56 w-56 rounded-full opacity-15 blur-3xl"
        />
      )}
      <header className="relative flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            username={poll.creator.username}
            avatarColor={poll.creator.avatarColor}
            size="sm"
          />
          <div className="min-w-0 text-xs">
            <Link
              href={`/u/${poll.creator.username}`}
              className="text-text font-semibold hover:underline"
            >
              {poll.creator.displayName || `@${poll.creator.username}`}
            </Link>
            <p className="text-muted">{formatRelativeTime(poll.createdAt)}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {poll.isFeatured && (
            <span className="bg-accent-soft text-accent-fg inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold">
              <Star aria-hidden="true" className="h-3 w-3" /> Featured
            </span>
          )}
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold",
              open
                ? "border-border text-text-secondary"
                : "border-border bg-surface-2 text-muted"
            )}
          >
            <Clock aria-hidden="true" className="h-3 w-3" />
            {timeLeftLabel(poll.endsAt, now)}
          </span>
        </div>
      </header>

      <h3
        className={cn(
          "font-heading text-text relative mt-3 font-bold tracking-tight",
          hero ? "text-xl sm:text-2xl" : "text-lg"
        )}
      >
        {poll.question}
      </h3>

      {poll.kind === "titles" ? (
        <div
          className={cn(
            "relative mt-4 grid gap-3",
            poll.options.length === 2
              ? "grid-cols-2"
              : poll.options.length === 3
                ? "grid-cols-3"
                : "grid-cols-2 sm:grid-cols-4"
          )}
        >
          {poll.options.map((o) => (
            <TitleOption
              key={o.id}
              option={o}
              chosen={poll.viewerOptionId === o.id}
              leader={leader === o.id}
              disabled={!open || pending !== null}
              pending={pending === o.id}
              showResults={poll.resultsVisible}
              onVote={() => vote(o.id)}
            />
          ))}
          {isVersus && (
            <span
              aria-hidden="true"
              className="bg-gradient-brand text-primary-foreground glow-soft font-heading absolute top-[38%] left-1/2 z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-sm font-black"
            >
              VS
            </span>
          )}
        </div>
      ) : (
        <ul className="relative mt-4 space-y-2">
          {poll.options.map((o) => (
            <li key={o.id}>
              <TextOption
                option={o}
                chosen={poll.viewerOptionId === o.id}
                leader={leader === o.id}
                disabled={!open || pending !== null}
                pending={pending === o.id}
                showResults={poll.resultsVisible}
                onVote={() => vote(o.id)}
              />
            </li>
          ))}
        </ul>
      )}

      <footer className="text-muted relative mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="tabular-nums">
          {poll.totalVotes} {poll.totalVotes === 1 ? "vote" : "votes"}
          {!poll.resultsVisible && open && " · Vote to see results"}
          {poll.viewerOptionId && open && " · You can change your vote"}
        </span>
        {(poll.isCreator || viewerIsAdmin) && (
          <span className="flex items-center gap-1">
            {viewerIsAdmin && (
              <button
                type="button"
                onClick={feature}
                className="hover:text-text focus-visible:ring-ring inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 focus:outline-none focus-visible:ring-2"
              >
                <Star aria-hidden="true" className="h-3.5 w-3.5" />
                {poll.isFeatured ? "Unfeature" : "Feature"}
              </button>
            )}
            <button
              type="button"
              onClick={remove}
              className="hover:text-danger focus-visible:ring-ring inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 focus:outline-none focus-visible:ring-2"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
              Remove
            </button>
          </span>
        )}
      </footer>
    </article>
  );
}

interface OptionProps {
  option: ArenaOption;
  chosen: boolean;
  leader: boolean;
  disabled: boolean;
  pending: boolean;
  showResults: boolean;
  onVote: () => void;
}

function ResultBar({ percent }: { percent: number }) {
  return (
    <span
      aria-hidden="true"
      className="bg-surface-2 block h-1.5 w-full overflow-hidden rounded-full"
    >
      <span
        className="bg-gradient-brand block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none"
        style={{ width: `${percent}%` }}
      />
    </span>
  );
}

function TitleOption({
  option,
  chosen,
  leader,
  disabled,
  pending,
  showResults,
  onVote,
}: OptionProps) {
  const t = option.title;
  if (!t) return null;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <button
        type="button"
        onClick={onVote}
        disabled={disabled && !chosen}
        aria-pressed={chosen}
        aria-label={`Vote for ${t.title}`}
        className={cn(
          "group focus-visible:ring-ring relative rounded-[var(--radius-poster)] border-2 transition-transform focus:outline-none focus-visible:ring-2 motion-reduce:transition-none",
          chosen
            ? "border-primary glow-soft"
            : "hover:border-border-hover border-transparent hover:-translate-y-0.5",
          pending && "opacity-70"
        )}
      >
        <GeneratedCover
          id={t.id}
          title={t.title}
          type={t.type}
          year={t.year}
          format={t.format}
          coverUrl={t.coverUrl}
          size="responsive"
        />
        {chosen && (
          <span className="bg-primary text-primary-foreground absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full">
            <Check aria-hidden="true" className="h-4 w-4" />
          </span>
        )}
        {leader && (
          <span className="bg-elevated text-accent-fg absolute top-2 left-2 flex h-7 w-7 items-center justify-center rounded-full">
            <Crown aria-hidden="true" className="h-4 w-4" />
            <span className="sr-only">Leading</span>
          </span>
        )}
      </button>
      <Link
        href={`/title/${t.slug}`}
        className="text-text line-clamp-2 text-sm font-semibold hover:underline"
      >
        {t.title}
      </Link>
      {showResults && option.percent !== null && (
        <div className="space-y-1">
          <ResultBar percent={option.percent} />
          <p className="text-text-secondary text-xs font-semibold tabular-nums">
            {option.percent}%
          </p>
        </div>
      )}
    </div>
  );
}

function TextOption({
  option,
  chosen,
  leader,
  disabled,
  pending,
  showResults,
  onVote,
}: OptionProps) {
  return (
    <button
      type="button"
      onClick={onVote}
      disabled={disabled && !chosen}
      aria-pressed={chosen}
      className={cn(
        "focus-visible:ring-ring relative w-full overflow-hidden rounded-xl border px-4 py-3 text-left transition-colors focus:outline-none focus-visible:ring-2",
        chosen
          ? "border-primary bg-accent-soft"
          : "border-border bg-surface-2 hover:border-border-hover",
        pending && "opacity-70"
      )}
    >
      {showResults && option.percent !== null && (
        <span
          aria-hidden="true"
          className="bg-primary/10 absolute inset-y-0 left-0 transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${option.percent}%` }}
        />
      )}
      <span className="relative flex items-center justify-between gap-3">
        <span className="text-text flex items-center gap-2 text-sm font-semibold">
          {chosen && (
            <Check aria-hidden="true" className="text-accent-fg h-4 w-4" />
          )}
          {leader && (
            <Crown aria-hidden="true" className="text-accent-fg h-4 w-4" />
          )}
          {option.label}
        </span>
        {showResults && option.percent !== null && (
          <span className="text-text-secondary text-sm font-semibold tabular-nums">
            {option.percent}%
          </span>
        )}
      </span>
    </button>
  );
}
