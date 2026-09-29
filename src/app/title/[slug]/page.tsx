import { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getTitleBySlug,
  getRelatedTitles,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { getReviewsByTitleSlug } from "@/lib/mock/data";
import { TitleClientView } from "./title-client";
import { DevBanner } from "@/components/layout/dev-banner";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getTitleBySlug(slug);

  if (!result) {
    return {
      title: "Title Not Found — Kanon Light",
    };
  }

  const { title, raw } = result;
  const typeLabel =
    title.type === "anime"
      ? "Anime"
      : title.type === "manhwa"
        ? "Manhwa"
        : "Manga";

  const isUnpublished = !raw.isPublishable;

  return {
    title: `${title.title} (${typeLabel}) — Kanon Light`,
    description: title.synopsis
      ? title.synopsis.slice(0, 160)
      : `Discover community reviews and ratings for ${title.title} on Kanon Light.`,
    robots: isUnpublished
      ? {
          index: false,
          follow: false,
        }
      : undefined,
    openGraph: {
      title: `${title.title} — Kanon Light`,
      description: title.synopsis?.slice(0, 160),
      type: "website",
    },
  };
}

export default async function TitlePage({ params }: PageProps) {
  const { slug } = await params;
  const result = await getTitleBySlug(slug);

  if (!result) {
    notFound();
  }

  const { title, attributionText } = result;
  const showDevBanner = isDevUnpublishedMode();

  const [related, reviews] = await Promise.all([
    getRelatedTitles(title.id, 6),
    getReviewsByTitleSlug(slug),
  ]);

  return (
    <div className="flex flex-1 flex-col">
      <DevBanner
        show={showDevBanner}
        attribution={
          attributionText || "Data via Jikan / MyAnimeList (development only)"
        }
      />
      <TitleClientView
        title={title}
        initialReviews={reviews}
        relatedTitles={related}
      />
    </div>
  );
}
