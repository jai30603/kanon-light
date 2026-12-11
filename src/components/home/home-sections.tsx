import Link from "next/link";
import { FireButton } from "@/components/interest/fire-button";
import type { InterestState } from "@/features/interest/queries";
import {
  ArrowRight,
  CalendarClock,
  ExternalLink,
  Newspaper,
  type LucideIcon,
} from "lucide-react";
import type { Title } from "@/lib/types";
import type { NewsItemDTO } from "@/features/news/queries";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { safeExternalHref } from "@/lib/urls";

/** Shared section header: icon, heading, optional note and a View all link. */
export function HomeSectionHeader({
  id,
  icon: Icon,
  heading,
  description,
  href,
}: {
  id: string;
  icon: LucideIcon;
  heading: string;
  description?: string;
  href?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div className="min-w-0">
        <h2
          id={id}
          className="font-heading text-text flex items-center gap-2 text-lg font-bold tracking-tight"
        >
          <Icon aria-hidden="true" className="text-accent-fg h-5 w-5" />
          {heading}
        </h2>
        {description && (
          <p className="text-muted mt-0.5 text-xs">{description}</p>
        )}
      </div>
      {href && (
        <Link
          href={href}
          className="text-text-secondary hover:text-accent-fg inline-flex min-h-11 items-center gap-1 text-xs font-semibold transition-colors sm:min-h-0"
        >
          View all
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}

/** Wide cards for titles that are announced but not out yet. */
export function ComingSoonGrid({
  items,
  interest = null,
}: {
  items: Title[];
  /** Fire counts per title id; null while the interestFire switch is off. */
  interest?: Record<string, InterestState> | null;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="coming-soon-heading" className="space-y-3">
      <HomeSectionHeader
        id="coming-soon-heading"
        icon={CalendarClock}
        heading="Just announced"
        description={
          interest
            ? "Newly announced titles, newest first. Tap the fire if you're interested."
            : "Newly announced titles, newest first."
        }
        href="/season"
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {items.map((t) => {
          const when = t.season ?? (t.year ? String(t.year) : "Date TBA");
          const format = t.format?.replace(/\s*\(.*\)$/, "");
          return (
            <li key={t.id} className="relative">
              {interest && t.status === "upcoming" && (
                <FireButton
                  titleId={t.id}
                  titleName={t.title}
                  initialTotal={interest[t.id]?.total ?? 0}
                  initialMine={interest[t.id]?.mine ?? false}
                  className="absolute top-2 right-2 z-30"
                />
              )}
              <Link
                href={`/title/${t.slug}`}
                className="group focus-visible:ring-ring block rounded-[var(--radius-poster)] focus:outline-none focus-visible:ring-2"
              >
                <div className="relative">
                  <GeneratedCover
                    id={t.id}
                    title={t.title}
                    type={t.type}
                    year={t.year}
                    coverUrl={t.coverImageUrl}
                    aspectRatio="poster"
                    showDetails={false}
                    className="group-hover:border-border-hover rounded-[var(--radius-poster)]"
                  />
                  <span className="bg-background/85 text-info absolute inset-x-2 bottom-2 z-20 truncate rounded-full px-2 py-1 text-center text-[11px] font-semibold backdrop-blur">
                    {when}
                  </span>
                </div>
                <p className="text-text group-hover:text-accent-fg mt-2 line-clamp-2 min-h-[2lh] text-xs leading-snug font-semibold transition-colors">
                  {t.title}
                </p>
                {format && (
                  <p className="text-muted mt-0.5 truncate text-[11px]">
                    {format}
                  </p>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function formatNewsDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Three latest headlines as cards. Only headline, source and date. */
export function NewsCards({ items }: { items: NewsItemDTO[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="home-news-heading" className="space-y-3">
      <HomeSectionHeader
        id="home-news-heading"
        icon={Newspaper}
        heading="Latest news"
        href="/kanongram?tab=news"
      />
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {items.slice(0, 3).map((item) => {
          const href = safeExternalHref(item.sourceUrl);
          const date = formatNewsDate(item.publishedAt);
          const body = (
            <>
              <p className="text-text group-hover:text-accent-fg line-clamp-3 text-sm leading-snug font-semibold transition-colors">
                {item.headline}
              </p>
              <div className="text-muted mt-auto flex items-center gap-1.5 pt-3 text-[11px]">
                <span className="text-accent-fg truncate font-semibold">
                  {item.sourceName}
                </span>
                {date && <span>· {date}</span>}
                {href && (
                  <ExternalLink
                    aria-hidden="true"
                    className="ml-auto h-3.5 w-3.5 shrink-0"
                  />
                )}
              </div>
            </>
          );
          const cls =
            "group border-border bg-surface hover:border-border-hover focus-visible:ring-ring flex h-full min-h-28 flex-col rounded-[var(--radius-row)] border p-4 transition-colors focus:outline-none focus-visible:ring-2";
          return (
            <li key={item.id}>
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer nofollow ugc"
                  className={cls}
                >
                  {body}
                </a>
              ) : (
                <Link href="/kanongram?tab=news" className={cls}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
