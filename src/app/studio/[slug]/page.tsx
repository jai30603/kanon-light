import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { getPlatformFeatures } from "@/features/platform/config";
import { getStudio, getStudioTitles } from "@/features/studios/queries";
import { STUDIO_MAX_PAGE } from "@/features/studios/sql";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { PosterTile } from "@/components/platform/poster-tile";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import type { MediaType } from "@/lib/types";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

interface StudioPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}

const TYPES: { key: MediaType; label: string }[] = [
  { key: "anime", label: "Anime" },
  { key: "manga", label: "Manga" },
  { key: "manhwa", label: "Manhwa" },
  { key: "novel", label: "Novels" },
];

function cleanSlug(raw: string) {
  return decodeURIComponent(raw).trim().toLowerCase().slice(0, 200);
}

function parseType(v: SearchParams[string]): MediaType | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return TYPES.find((t) => t.key === s)?.key;
}

function parsePage(v: SearchParams[string]): number {
  const n = Number.parseInt((Array.isArray(v) ? v[0] : v) ?? "1", 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), STUDIO_MAX_PAGE) : 1;
}

function href(slug: string, type?: MediaType, page = 1) {
  const sp = new URLSearchParams();
  if (type) sp.set("type", type);
  if (page > 1) sp.set("page", String(page));
  const q = sp.toString();
  return q ? `/studio/${slug}?${q}` : `/studio/${slug}`;
}

export async function generateMetadata({
  params,
}: StudioPageProps): Promise<Metadata> {
  // Studio pages are not indexed yet; they carry no text of their own.
  const robots = { index: false, follow: false };
  const features = await getPlatformFeatures();
  if (!features.studioPages) return { title: "Kanon Light", robots };
  const studio = await getStudio(cleanSlug((await params).slug));
  return {
    title: studio ? `${studio.name} — Kanon Light` : "Kanon Light",
    robots,
  };
}

export default async function StudioPage({
  params,
  searchParams,
}: StudioPageProps) {
  const features = await getPlatformFeatures();
  if (!features.studioPages) return <FeatureOff name="Studio pages" />;

  const slug = cleanSlug((await params).slug);
  const studio = await getStudio(slug);
  if (!studio) notFound();

  const sp = await searchParams;
  const type = parseType(sp.type);
  const page = parsePage(sp.page);
  const { titles, hasMore } = await getStudioTitles(studio.id, page, type);
  const typesWithTitles = TYPES.filter((t) => (studio.byType[t.key] ?? 0) > 0);
  const shown = type ? (studio.byType[type] ?? 0) : studio.total;

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-8 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <PageHeader
        icon={Building2}
        eyebrow="Studio"
        title={studio.name}
        description={`${studio.total} ${studio.total === 1 ? "title" : "titles"} on Kanon Light`}
      />

      {typesWithTitles.length > 1 && (
        <nav
          aria-label="Filter by type"
          className="glass flex w-fit max-w-full scrollbar-none gap-1 overflow-x-auto overflow-y-hidden rounded-full border p-1"
        >
          {[{ key: undefined, label: "All" }, ...typesWithTitles].map((t) => {
            const active = t.key === type;
            const count = t.key ? studio.byType[t.key] : studio.total;
            return (
              <Link
                key={t.label}
                href={href(studio.slug, t.key)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-ring inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-text-secondary hover:bg-surface-2 hover:text-text"
                )}
              >
                {t.label}
                <span className="tabular-nums opacity-70">{count}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {titles.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Nothing here"
          description={
            shown === 0
              ? "This studio has no titles of this type."
              : "There are no more titles on this page."
          }
          action={
            <Button asChild variant="outline" size="sm">
              <Link href={href(studio.slug)}>See all titles</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {titles.map((t) => (
            <li key={t.id}>
              <PosterTile title={t} />
            </li>
          ))}
        </ul>
      )}

      {(page > 1 || hasMore) && (
        <nav
          aria-label="Pages"
          className="flex items-center justify-center gap-3"
        >
          {page > 1 && (
            <Button asChild variant="outline" size="sm">
              <Link href={href(studio.slug, type, page - 1)}>Previous</Link>
            </Button>
          )}
          <span className="text-muted text-sm tabular-nums">Page {page}</span>
          {hasMore && page < STUDIO_MAX_PAGE && (
            <Button asChild variant="outline" size="sm">
              <Link href={href(studio.slug, type, page + 1)}>Next</Link>
            </Button>
          )}
        </nav>
      )}
    </div>
  );
}
