"use client";

import * as React from "react";
import Link from "next/link";
import { Clock, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RatingBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import type { ScheduleItem } from "@/features/season/queries";
import {
  airingState,
  formatWait,
  groupWeek,
  pickSpotlight,
  topEntries,
  type WeekEntry,
} from "@/features/season/week";
import { ListButton, useAddedToList } from "./list-button";
import { cn } from "@/lib/utils";

/** Shows listed per day before "Show more". */
const DAY_PREVIEW = 8;

const subscribeMinute = (onChange: () => void) => {
  const timer = window.setInterval(onChange, 15_000);
  return () => window.clearInterval(timer);
};
/** Current minute; stable between renders within a minute. */
const getMinute = () => Math.floor(Date.now() / 60_000);
const getServerMinute = () => null;

const timeFmt = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const longDayFmt = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
});

const dayName = (i: number, date: Date) =>
  i === 0 ? "Today" : i === 1 ? "Tomorrow" : weekdayFmt.format(date);
const countLabel = (n: number) => `${n} ${n === 1 ? "show" : "shows"}`;

/** The viewer's airing week: what's next, a day picker and that day's shows. */
export function AiringWeek({ items: initial }: { items: ScheduleItem[] }) {
  const minute = React.useSyncExternalStore(
    subscribeMinute,
    getMinute,
    getServerMinute
  );
  const { added, markAdded } = useAddedToList();
  const [dayKey, setDayKey] = React.useState<string | null>(null);
  const [onlyMine, setOnlyMine] = React.useState(false);
  const [showAll, setShowAll] = React.useState(false);

  const items = React.useMemo(
    () =>
      initial.map((i) =>
        added.has(i.title.id) && !i.viewerStatus
          ? { ...i, viewerStatus: "plan_to" }
          : i
      ),
    [initial, added]
  );

  // The week depends on the viewer's clock, so it can't render on the server.
  if (minute === null) {
    return (
      <div role="status" className="space-y-6">
        <span className="sr-only">Loading your airing week</span>
        <div className="bg-surface-2 h-60 rounded-[var(--radius-hero)] motion-safe:animate-pulse" />
        <div className="bg-surface-2 h-24 rounded-[var(--radius-card)] motion-safe:animate-pulse" />
      </div>
    );
  }

  const now = new Date(minute * 60_000);
  const hasMine = items.some((i) => i.viewerStatus);
  const days = groupWeek(
    onlyMine ? items.filter((i) => i.viewerStatus) : items,
    now
  );
  const index = Math.max(
    0,
    days.findIndex((d) => d.key === dayKey)
  );
  const day = days[index];
  const top = topEntries(day.entries, DAY_PREVIEW);
  const hiddenCount = day.entries.length - top.length;
  const shown = showAll ? day.entries : top;
  const spotlight = pickSpotlight(items, now);

  return (
    <div className="space-y-8">
      {spotlight && <NextUp entry={spotlight} now={now} onAdded={markAdded} />}

      <section aria-labelledby="week-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="week-heading"
              className="font-heading text-text text-xl font-bold tracking-tight"
            >
              Your airing week
            </h2>
            <p className="text-muted mt-0.5 flex items-center gap-1.5 text-xs">
              <Clock aria-hidden="true" className="h-3.5 w-3.5" />
              Times are in your time zone
            </p>
          </div>
          {hasMine && (
            <button
              type="button"
              aria-pressed={onlyMine}
              onClick={() => setOnlyMine((v) => !v)}
              className={cn(
                "focus-visible:ring-ring min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2",
                onlyMine
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border-strong text-text-secondary hover:text-text"
              )}
            >
              Only my list
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Pick a day"
          className="-mx-4 flex scrollbar-none gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:grid sm:grid-cols-7 sm:px-0"
        >
          {days.map((d, i) => {
            const active = i === index;
            return (
              <button
                key={d.key}
                type="button"
                aria-pressed={active}
                aria-label={`${longDayFmt.format(d.date)}, ${countLabel(d.entries.length)}`}
                onClick={() => {
                  setDayKey(d.key);
                  setShowAll(false);
                }}
                className={cn(
                  "focus-visible:ring-ring flex min-w-[5.25rem] shrink-0 flex-col items-center rounded-[var(--radius-row)] border px-2 py-2.5 transition-colors focus:outline-none focus-visible:ring-2 sm:min-w-0",
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border bg-surface text-text hover:border-border-hover"
                )}
              >
                <span
                  className={cn(
                    "text-xs font-semibold",
                    !active && "text-text-secondary"
                  )}
                >
                  {dayName(i, d.date)}
                </span>
                <span className="font-heading text-xl font-bold tabular-nums">
                  {d.date.getDate()}
                </span>
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    !active && "text-muted"
                  )}
                >
                  {countLabel(d.entries.length)}
                </span>
              </button>
            );
          })}
        </div>

        <h3 aria-live="polite" className="text-text-soft text-sm font-semibold">
          {longDayFmt.format(day.date)}
        </h3>
        {shown.length === 0 ? (
          <p className="border-border text-text-secondary rounded-[var(--radius-card)] border border-dashed p-8 text-center text-sm">
            {onlyMine
              ? "Nothing from your list airs on this day."
              : "Nothing airs on this day."}
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {shown.map((entry) => (
              <AiringRow
                key={entry.item.title.id}
                entry={entry}
                now={now}
                onAdded={markAdded}
              />
            ))}
          </ul>
        )}
        {hiddenCount > 0 && (
          <div className="flex justify-center">
            <Button
              variant="secondary"
              className="min-h-11 px-6"
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll
                ? "Show only the most popular"
                : `Show ${hiddenCount} more`}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

/** The most popular show airing in the next 24 hours, with a countdown. */
function NextUp({
  entry: { item, at },
  now,
  onAdded,
}: {
  entry: WeekEntry;
  now: Date;
  onAdded: (id: string) => void;
}) {
  const { title } = item;
  const tomorrow = at.toDateString() !== now.toDateString();
  const facts = [
    `${tomorrow ? "Tomorrow" : "Today"} at ${timeFmt.format(at)}`,
    item.genres.slice(0, 3).join(", "),
  ].filter(Boolean);
  return (
    <section
      aria-label="Next big episode"
      className="border-border bg-surface relative isolate overflow-hidden rounded-[var(--radius-hero)] border"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <GeneratedCover
          id={title.id}
          title={title.title}
          type={title.type}
          coverUrl={title.coverUrl}
          aspectRatio="wide"
          showTypeBadge={false}
          showDetails={false}
          className="h-full w-full scale-110 rounded-none border-0 opacity-50 blur-2xl"
        />
        <div className="from-surface via-surface/85 to-surface/40 absolute inset-0 bg-gradient-to-r" />
      </div>
      <div className="flex items-center gap-4 p-4 sm:gap-8 sm:p-7">
        <div className="w-24 shrink-0 sm:w-36">
          <GeneratedCover
            id={title.id}
            title={title.title}
            type={title.type}
            coverUrl={title.coverUrl}
            size="responsive"
            showTypeBadge={false}
            showDetails={false}
            className="rounded-[var(--radius-poster)] shadow-lg"
          />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-accent-fg text-sm font-semibold">
            New episode in {formatWait(at.getTime() - now.getTime())}
          </p>
          <h2 className="font-heading text-text line-clamp-3 text-xl leading-tight font-bold tracking-tight sm:line-clamp-2 sm:text-3xl">
            {title.title}
          </h2>
          <p className="text-text-secondary text-sm">{facts.join(" · ")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild className="min-h-11 px-5">
              <Link href={`/title/${title.slug}`}>View show</Link>
            </Button>
            <ListButton
              titleId={title.id}
              titleName={title.title}
              status={item.viewerStatus}
              onAdded={onAdded}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function AiringRow({
  entry: { item, at },
  now,
  onAdded,
}: {
  entry: WeekEntry;
  now: Date;
  onAdded: (id: string) => void;
}) {
  const { title } = item;
  const timed = item.slot.timeLocal !== null;
  const state = timed ? airingState(at, now) : "later";
  const facts =
    item.genres.length > 0 ? item.genres.slice(0, 2).join(", ") : title.format;
  return (
    <li className="group border-border bg-surface hover:border-border-hover relative flex items-center gap-3 rounded-[var(--radius-row)] border p-3 transition-colors sm:gap-4">
      <div className="w-14 shrink-0 sm:w-16">
        <GeneratedCover
          id={title.id}
          title={title.title}
          type={title.type}
          coverUrl={title.coverUrl}
          size="xs"
          showDetails={false}
        />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold tabular-nums">
          <span className={state === "aired" ? "text-muted" : "text-accent-fg"}>
            {timed ? timeFmt.format(at) : "Time not announced"}
          </span>
          {state === "now" && (
            <span className="text-accent-fg inline-flex items-center gap-1">
              <Radio aria-hidden="true" className="h-3.5 w-3.5" />
              Airing now
            </span>
          )}
          {state === "aired" && <span className="text-muted">Aired</span>}
          {state === "soon" && (
            <span className="text-text-secondary">
              in {formatWait(at.getTime() - now.getTime())}
            </span>
          )}
        </p>
        <Link
          href={`/title/${title.slug}`}
          className="text-text group-hover:text-accent-fg focus-visible:after:ring-ring line-clamp-2 text-sm leading-snug font-semibold transition-colors after:absolute after:inset-0 after:rounded-[var(--radius-row)] focus:outline-none focus-visible:after:ring-2"
        >
          {title.title}
        </Link>
        <div className="text-muted flex items-center gap-2 text-xs">
          {facts && <span className="truncate">{facts}</span>}
          <RatingBadge score={item.score} />
        </div>
      </div>
      <ListButton
        titleId={title.id}
        titleName={title.title}
        status={item.viewerStatus}
        onAdded={onAdded}
        compact
        className="relative z-10 shrink-0"
      />
    </li>
  );
}
