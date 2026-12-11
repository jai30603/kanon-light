import * as React from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import type { Title } from "@/lib/types";
import type { PublicFeaturedCollection } from "@/features/collections/queries";
import { PlatformFavicon } from "@/components/ui/platform-favicon";
import { safeExternalHref } from "@/lib/urls";
import { cleanFormat } from "./hero-facts";

const PANEL =
  "glass space-y-3 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]";

interface WatchLink {
  key: string;
  name: string;
  href: string;
  note: string;
  official: boolean;
  /** Search links are written by us; official ones come from the catalog. */
  rel: string;
}

function searchLink(name: string, href: string): WatchLink {
  return {
    key: `search-${name}`,
    name,
    href,
    note: "Search",
    official: false,
    rel: "noopener noreferrer",
  };
}

/** Official streaming links first, then a search link and the MAL entry. */
export function getWatchLinks(title: Title): WatchLink[] {
  const isAnime = title.type === "anime";
  const links: WatchLink[] = [];
  for (const stream of title.streamingLinks ?? []) {
    const href = safeExternalHref(stream.url);
    if (!href) continue;
    links.push({
      key: stream.id || stream.url,
      name: stream.platformName,
      href,
      note: "Official",
      official: true,
      rel: "noopener noreferrer nofollow ugc",
    });
  }
  const q = encodeURIComponent(title.title);
  links.push(
    isAnime
      ? searchLink("Crunchyroll", `https://www.crunchyroll.com/search?q=${q}`)
      : title.type === "novel"
        ? searchLink("Novel Updates", `https://www.novelupdates.com/?s=${q}`)
        : searchLink("MangaDex", `https://mangadex.org/search?q=${q}`)
  );
  const mal = title.externalIds?.find((e) => e.provider === "jikan");
  if (mal) {
    links.push({
      key: "mal",
      name: "MyAnimeList",
      href: `https://myanimelist.net/${isAnime ? "anime" : "manga"}/${mal.externalId}`,
      note: `Entry #${mal.externalId}`,
      official: false,
      rel: "noopener noreferrer",
    });
  }
  return links;
}

export interface DetailRow {
  label: string;
  value: React.ReactNode;
}

/** The Details panel rows; only rows with data. */
export function getDetailRows(
  title: Title,
  studioLinks: Array<{ name: string; slug: string }>
): DetailRow[] {
  const rows: DetailRow[] = [];
  const isAnime = title.type === "anime";
  const format = cleanFormat(title.format);
  if (format) rows.push({ label: "Format", value: format });
  if (title.episodes) rows.push({ label: "Episodes", value: title.episodes });
  if (title.durationMinutes) {
    rows.push({ label: "Duration", value: `${title.durationMinutes} min` });
  }
  if (title.chapters) rows.push({ label: "Chapters", value: title.chapters });
  if (title.volumes) rows.push({ label: "Volumes", value: title.volumes });
  const when = title.season || (title.year ? String(title.year) : null);
  if (when)
    rows.push({ label: isAnime ? "Premiered" : "Published", value: when });
  const credits = title.studiosOrAuthors ?? [];
  if (credits.length > 0) {
    const linked = new Map(studioLinks.map((s) => [s.name, s.slug]));
    rows.push({
      label: isAnime ? "Studio" : credits.length > 1 ? "Authors" : "Author",
      value: (
        <span className="flex flex-wrap justify-end gap-x-1">
          {credits.map((name, i) => {
            const slug = linked.get(name);
            return (
              <span key={name}>
                {slug ? (
                  <Link
                    href={`/studio/${slug}`}
                    className="text-accent-fg focus-visible:ring-ring rounded hover:underline focus:outline-none focus-visible:ring-2"
                  >
                    {name}
                  </Link>
                ) : (
                  name
                )}
                {i < credits.length - 1 && ","}
              </span>
            );
          })}
        </span>
      ),
    });
  }
  if (title.countryOfOrigin) {
    rows.push({ label: "Origin", value: title.countryOfOrigin.toUpperCase() });
  }
  if (title.ageRating)
    rows.push({ label: "Age rating", value: title.ageRating });
  return rows;
}

export interface TitleSidebarProps {
  title: Title;
  studioLinks: Array<{ name: string; slug: string }>;
  collections: PublicFeaturedCollection[];
  /** Server-rendered panels shown first (people you follow). */
  top?: React.ReactNode;
}

export function TitleSidebar({
  title,
  studioLinks,
  collections,
  top,
}: TitleSidebarProps) {
  const isAnime = title.type === "anime";
  const links = getWatchLinks(title);
  const rows = getDetailRows(title, studioLinks);
  return (
    <aside className="space-y-5">
      <section aria-labelledby="watch-heading" className={PANEL}>
        <h2
          id="watch-heading"
          className="font-heading text-text text-sm font-bold"
        >
          {isAnime ? "Where to watch" : "Where to read"}
        </h2>
        <ul className="space-y-2">
          {links.map((l) => (
            <li key={l.key}>
              <a
                href={l.href}
                target="_blank"
                rel={l.rel}
                className="bg-surface-2/80 border-border hover:border-border-hover group focus-visible:ring-ring flex items-center gap-3 rounded-xl border p-2.5 transition-colors focus:outline-none focus-visible:ring-2"
              >
                <PlatformFavicon
                  platformName={l.name}
                  url={l.href}
                  fallbackType={isAnime ? "anime" : "manga"}
                />
                <span className="min-w-0 flex-1">
                  <span className="text-text group-hover:text-accent-fg block truncate text-sm font-semibold">
                    {l.official
                      ? l.name
                      : `${l.note === "Search" ? "Search " : ""}${l.name}`}
                  </span>
                  <span className="text-muted block truncate text-[11px]">
                    {l.official
                      ? "Official"
                      : l.note === "Search"
                        ? "Search results"
                        : l.note}
                  </span>
                </span>
                <ExternalLink
                  aria-hidden="true"
                  className="text-muted group-hover:text-accent-fg h-3.5 w-3.5 shrink-0"
                />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {rows.length > 0 && (
        <section
          id="details"
          aria-labelledby="details-heading"
          className={`${PANEL} scroll-mt-32`}
        >
          <h2
            id="details-heading"
            className="font-heading text-text text-sm font-bold"
          >
            Details
          </h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-xs">
            {rows.map((r) => (
              <React.Fragment key={r.label}>
                <dt className="text-muted">{r.label}</dt>
                <dd className="text-text text-right font-medium">{r.value}</dd>
              </React.Fragment>
            ))}
          </dl>
        </section>
      )}

      {top}

      {collections.length > 0 && (
        <section aria-labelledby="collections-heading" className={PANEL}>
          <h2
            id="collections-heading"
            className="font-heading text-text text-sm font-bold"
          >
            In collections
          </h2>
          <ul className="space-y-1">
            {collections.map((col) => (
              <li key={col.id}>
                <Link
                  href={`/collections/${col.id}`}
                  className="hover:bg-surface-2 group focus-visible:ring-ring flex items-center gap-3 rounded-xl px-2 py-2 transition-colors focus:outline-none focus-visible:ring-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="text-text group-hover:text-accent-fg block truncate text-sm font-medium">
                      {col.name}
                    </span>
                    <span className="text-muted block truncate text-[11px]">
                      @{col.owner.username} · {col.itemCount}{" "}
                      {col.itemCount === 1 ? "title" : "titles"}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="text-muted group-hover:text-accent-fg h-3.5 w-3.5 shrink-0"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
