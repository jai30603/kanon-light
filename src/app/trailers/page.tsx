import { Metadata } from "next";
import {
  listTitlesWithTrailers,
  listNewReleaseTrailers,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { TrailersClient } from "./trailers-client";
import { DevBanner } from "@/components/layout/dev-banner";
import type { MediaType } from "@/lib/types";

export const metadata: Metadata = {
  title: "Official Anime & Manga Trailers | Kanon",
  description:
    "Explore official promotional videos, teasers, and trailers for anime and manga series on Kanon.",
};

export const revalidate = 0;

interface TrailersPageProps {
  searchParams: Promise<{
    type?: string;
    cursor?: string;
  }>;
}

export default async function TrailersPage({
  searchParams,
}: TrailersPageProps) {
  const params = await searchParams;
  const currentType = params.type || "all";
  const showDevBanner = isDevUnpublishedMode();

  const [trailersRes, newReleasesRes] = await Promise.all([
    listTitlesWithTrailers({
      type: currentType !== "all" ? (currentType as MediaType) : undefined,
      cursor: params.cursor,
      limit: 16,
    }),
    listNewReleaseTrailers(
      currentType !== "all" ? (currentType as MediaType) : undefined,
      8
    ),
  ]);

  return (
    <div className="bg-background w-full flex-1 px-4 py-8 sm:px-6">
      <DevBanner
        show={showDevBanner}
        attribution="Data via Jikan / MyAnimeList (development only)"
      />
      <div className="mx-auto max-w-7xl">
        <TrailersClient
          key={currentType}
          initialItems={trailersRes.items}
          initialNextCursor={trailersRes.nextCursor}
          totalCount={trailersRes.totalCount}
          currentType={currentType}
          newReleases={newReleasesRes}
        />
      </div>
    </div>
  );
}
