"use client";

import * as React from "react";
import Link from "next/link";
import { Clock } from "lucide-react";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { nextAiring } from "@/features/season/schedule";
import type { ScheduleItem } from "@/features/season/queries";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};
/** Current minute; stable between renders within a minute. */
const getMinute = () => Math.floor(Date.now() / 60000);
const getServerMinute = () => null;

interface Placed {
  item: ScheduleItem;
  at: Date;
}

/** Groups the next seven days of airings by the viewer's local day. */
export function groupByLocalDay(
  items: ScheduleItem[],
  now: Date
): { key: string; date: Date; entries: Placed[] }[] {
  const days: { key: string; date: Date; entries: Placed[] }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    days.push({ key: d.toDateString(), date: d, entries: [] });
  }
  for (const item of items) {
    const at = nextAiring(item.slot, now);
    const day = days.find((d) => d.key === at.toDateString());
    if (day) day.entries.push({ item, at });
  }
  for (const d of days)
    d.entries.sort((a, b) => a.at.getTime() - b.at.getTime());
  return days;
}

export function AiringSchedule({ items }: { items: ScheduleItem[] }) {
  const minute = React.useSyncExternalStore(
    noopSubscribe,
    getMinute,
    getServerMinute
  );
  const [onlyMine, setOnlyMine] = React.useState(false);
  const hasMine = items.some((i) => i.viewerStatus);

  if (minute === null) {
    return (
      <div
        aria-busy="true"
        className="glass text-muted rounded-[var(--radius-card)] border p-8 text-center text-sm"
      >
        Loading your local schedule…
      </div>
    );
  }

  const now = new Date(minute * 60000);
  const visible = onlyMine ? items.filter((i) => i.viewerStatus) : items;
  const days = groupByLocalDay(visible, now);
  const timeFmt = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const dayFmt = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-text-secondary flex items-center gap-1.5 text-xs">
          <Clock aria-hidden="true" className="h-3.5 w-3.5" />
          Times are in your time zone (
          {Intl.DateTimeFormat().resolvedOptions().timeZone}).
        </p>
        {hasMine && (
          <button
            type="button"
            aria-pressed={onlyMine}
            onClick={() => setOnlyMine((v) => !v)}
            className={cn(
              "focus-visible:ring-ring min-h-10 rounded-full border px-4 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2",
              onlyMine
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border-strong text-text-secondary hover:text-text"
            )}
          >
            Only my list
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {days.map((day, i) => (
          <section
            key={day.key}
            aria-label={dayFmt.format(day.date)}
            className={cn(
              "glass space-y-3 rounded-[var(--radius-card)] border p-4",
              i === 0 && "border-border-hover glow-soft"
            )}
          >
            <h3 className="font-heading text-text flex items-baseline justify-between text-sm font-bold">
              <span>
                {i === 0
                  ? "Today"
                  : i === 1
                    ? "Tomorrow"
                    : dayFmt.format(day.date)}
              </span>
              <span className="text-muted text-xs font-medium tabular-nums">
                {day.entries.length}{" "}
                {day.entries.length === 1 ? "show" : "shows"}
              </span>
            </h3>
            {day.entries.length === 0 ? (
              <p className="text-muted text-xs">Nothing airing.</p>
            ) : (
              <ul className="space-y-1">
                {day.entries.map(({ item, at }) => (
                  <li key={item.title.id}>
                    <Link
                      href={`/title/${item.title.slug}`}
                      className="group hover:bg-surface-2 focus-visible:ring-ring flex items-center gap-3 rounded-xl p-1.5 transition-colors focus:outline-none focus-visible:ring-2"
                    >
                      <span className="text-accent-fg w-16 shrink-0 text-xs font-bold tabular-nums">
                        {item.slot.timeLocal ? timeFmt.format(at) : "TBA"}
                      </span>
                      <div className="w-9 shrink-0">
                        <GeneratedCover
                          id={item.title.id}
                          title={item.title.title}
                          type={item.title.type}
                          coverUrl={item.title.coverUrl}
                          size="responsive"
                        />
                      </div>
                      <span className="text-text group-hover:text-accent-fg min-w-0 flex-1 truncate text-sm font-medium transition-colors">
                        {item.title.title}
                      </span>
                      {item.viewerStatus && (
                        <span className="bg-accent-soft text-accent-fg shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold">
                          In list
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
