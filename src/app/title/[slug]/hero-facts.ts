import type { MediaType, Title } from "@/lib/types";

export interface HeroFact {
  label: "Status" | "Length" | "Studio";
  value: string;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

const TYPE_LABELS: Record<MediaType, string> = {
  anime: "Anime",
  manga: "Manga",
  manhwa: "Manhwa",
  novel: "Novel",
};

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Catalog status values (titles.status) and their display labels. */
const STATUS_LABELS: Record<string, string> = {
  finished: "Finished",
  ongoing: "Ongoing",
  upcoming: "Upcoming",
  hiatus: "On hiatus",
  cancelled: "Cancelled",
};

/**
 * `rawStatus` is the catalog status. "unknown" or empty means there is no
 * status data, so no tile. Without a catalog status (mock data) the
 * normalised UI status is used.
 */
function statusValue(title: Title): string | null {
  if (title.rawStatus === null || title.rawStatus === undefined) {
    return title.status ? capitalize(title.status) : null;
  }
  const raw = title.rawStatus.trim().toLowerCase();
  if (!raw || raw === "unknown") return null;
  return STATUS_LABELS[raw] ?? capitalize(raw);
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function lengthValue(title: Title): string | null {
  const parts: string[] = [];
  if (title.episodes) parts.push(plural(title.episodes, "ep", "eps"));
  else if (title.chapters) parts.push(plural(title.chapters, "ch", "ch"));
  else if (title.volumes) parts.push(plural(title.volumes, "vol", "vols"));
  else if (title.episodesOrChapters?.trim()) {
    parts.push(title.episodesOrChapters.trim());
  }
  if (title.durationMinutes) parts.push(`${title.durationMinutes} min/ep`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

function studioValue(title: Title): string | null {
  if (title.type !== "anime") return null;
  const studios = (
    title.studios && title.studios.length > 0
      ? title.studios
      : title.studiosOrAuthors
  )?.filter((s) => s.trim().length > 0);
  return studios && studios.length > 0 ? studios.join(", ") : null;
}

/**
 * Fact tiles for the title hero. A tile is returned only when its data
 * exists. Studio applies to anime only (other types credit authors in the
 * production panel). There is no Source tile: the catalog has no
 * source-material field yet.
 */
export function getHeroFacts(title: Title): HeroFact[] {
  const facts: HeroFact[] = [];
  const status = statusValue(title);
  if (status) facts.push({ label: "Status", value: status });
  const length = lengthValue(title);
  if (length) facts.push({ label: "Length", value: length });
  const studio = studioValue(title);
  if (studio) facts.push({ label: "Studio", value: studio });
  return facts;
}

/** Browse / {type} / {title}. The last item is the current page. */
export function getTitleBreadcrumb(title: Title): BreadcrumbItem[] {
  return [
    { label: "Browse", href: "/browse" },
    {
      label: TYPE_LABELS[title.type] ?? capitalize(title.type),
      href: `/browse?type=${encodeURIComponent(title.type)}`,
    },
    { label: title.title },
  ];
}

export interface HeroMeta {
  /** Format, season or year, length and credits, in that order. */
  items: string[];
  /** Catalog status label, shown with a dot; null when unknown. */
  status: string | null;
  /** True when the title is out (airing or finished). */
  isReleased: boolean;
}

function creditsValue(title: Title): string | null {
  if (title.type === "anime") return studioValue(title);
  const authors = (title.studiosOrAuthors ?? []).filter((s) => s.trim());
  if (authors.length === 0) return null;
  return authors.length > 2
    ? `${authors.slice(0, 2).join(", ")} +${authors.length - 2}`
    : authors.join(", ");
}

/**
 * One line of facts under the title: "TV · Spring 2013 · 25 eps · 24 min/ep
 * · Wit Studio", plus the status. Only facts with data are returned.
 */
/** "TV (25 eps)" -> "TV": the length is shown on its own. */
export function cleanFormat(format: string | null | undefined): string {
  return (format ?? "").replace(/\s*\([^)]*\)\s*$/, "").trim();
}

export function getHeroMeta(title: Title): HeroMeta {
  const items: string[] = [];
  const format = cleanFormat(title.format);
  if (format) items.push(format);
  const when = title.season?.trim() || (title.year ? String(title.year) : "");
  if (when) items.push(when);
  const length = lengthValue(title);
  // Some sources put the status in the length text ("Ongoing"): skip it.
  if (
    length &&
    !/^(ongoing|unknown|finished|publishing|airing|tba|\?)$/i.test(length)
  ) {
    items.push(length);
  }
  const credits = creditsValue(title);
  if (credits) items.push(credits);
  const raw = (title.rawStatus ?? title.status ?? "").trim().toLowerCase();
  return {
    items,
    status: statusValue(title),
    isReleased: raw !== "upcoming" && raw !== "",
  };
}
