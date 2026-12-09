import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, MessageSquare } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getTitleBySlug } from "@/features/catalog/queries";
import { getPlatformFeatures } from "@/features/platform/config";
import { getEpisodeStats, getEpisodeThread } from "@/features/season/queries";
import { episodeNumberSchema } from "@/features/season/schemas";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { EpisodeThread } from "@/components/season/episode-thread";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string; episode: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { episode } = await params;
  return {
    title: `Episode ${Number.parseInt(episode, 10) || ""} discussion — Kanon Light`,
    robots: { index: false, follow: false },
  };
}

export default async function EpisodePage({ params }: Props) {
  const { slug, episode: rawEpisode } = await params;
  const features = await getPlatformFeatures();
  if (!features.checkins) notFound();
  const parsed = episodeNumberSchema.safeParse(Number(rawEpisode));
  if (!parsed.success) notFound();
  const episode = parsed.data;

  const result = await getTitleBySlug(slug);
  if (!result || result.raw.type !== "anime") notFound();
  const { title, raw } = result;
  if (raw.episodes && episode > raw.episodes) notFound();

  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;
  const [comments, stats] = await Promise.all([
    getEpisodeThread(raw.id, episode, viewerId),
    getEpisodeStats(raw.id, viewerId),
  ]);
  const stat = stats.find((s) => s.episode === episode);
  const spoilerGate = comments.length > 0 && !stat?.viewerChecked;

  const nav = (ep: number, label: string, Icon: typeof ChevronLeft) => (
    <Link
      href={`/title/${slug}/episode/${ep}`}
      className="border-border-strong hover:bg-surface-2 text-text focus-visible:ring-ring inline-flex min-h-11 items-center gap-1 rounded-full border px-4 text-xs font-semibold focus:outline-none focus-visible:ring-2"
    >
      {Icon === ChevronLeft && <Icon aria-hidden="true" className="h-4 w-4" />}
      {label}
      {Icon === ChevronRight && <Icon aria-hidden="true" className="h-4 w-4" />}
    </Link>
  );

  return (
    <div className="animate-fade-up mx-auto max-w-3xl space-y-6 px-4 pt-4 pb-16 sm:px-6">
      <header className="glass flex items-center gap-4 rounded-[var(--radius-hero)] border p-4 sm:p-5">
        <Link
          href={`/title/${slug}`}
          className="w-16 shrink-0"
          aria-label={title.title}
        >
          <GeneratedCover
            id={raw.id}
            title={title.title}
            type="anime"
            coverUrl={title.coverImageUrl}
            size="responsive"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <span className="eyebrow inline-flex items-center gap-1">
            <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" /> Episode
            discussion
          </span>
          <h1 className="font-heading text-text truncate text-xl font-black sm:text-2xl">
            <Link href={`/title/${slug}`} className="hover:text-accent-fg">
              {title.title}
            </Link>
          </h1>
          <p className="text-text-secondary text-sm tabular-nums">
            Episode {episode}
            {raw.episodes ? ` of ${raw.episodes}` : ""} · {stat?.checkins ?? 0}{" "}
            watched · {comments.length} comments
          </p>
        </div>
      </header>

      <nav aria-label="Other episodes" className="flex justify-between gap-2">
        {episode > 1 ? (
          nav(episode - 1, `Episode ${episode - 1}`, ChevronLeft)
        ) : (
          <span />
        )}
        {!raw.episodes || episode < raw.episodes ? (
          nav(episode + 1, `Episode ${episode + 1}`, ChevronRight)
        ) : (
          <span />
        )}
      </nav>

      <EpisodeThread
        titleId={raw.id}
        episode={episode}
        comments={comments}
        viewerId={viewerId}
        viewerIsAdmin={session?.profile.role === "admin"}
        spoilerGate={spoilerGate}
      />
    </div>
  );
}
