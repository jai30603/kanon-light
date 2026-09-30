import {
  browseTitles,
  getGenres,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { BrowseClient } from "./browse-client";
import { DevBanner } from "@/components/layout/dev-banner";
import type { MediaType } from "@/lib/types";

export const revalidate = 0;

interface BrowsePageProps {
  searchParams: Promise<{
    q?: string;
    type?: string;
    genre?: string;
    sort?: string;
    cursor?: string;
  }>;
}

export default async function BrowsePage({ searchParams }: BrowsePageProps) {
  const params = await searchParams;
  const currentQuery = params.q || "";
  const currentType = params.type || "all";
  const currentGenre = params.genre || "all";
  const currentSort = params.sort || "latest";
  const showDevBanner = isDevUnpublishedMode();

  const [genres, browseRes] = await Promise.all([
    getGenres(),
    browseTitles({
      q: currentQuery || undefined,
      type: currentType !== "all" ? (currentType as MediaType) : undefined,
      genre: currentGenre !== "all" ? currentGenre : undefined,
      sort: currentSort as "latest" | "title" | "popularity",
      cursor: params.cursor,
      limit: 25,
    }),
  ]);

  return (
    <div className="bg-background w-full flex-1 px-4 py-8 sm:px-6">
      <DevBanner
        show={showDevBanner}
        attribution="Data via Jikan / MyAnimeList (development only)"
      />
      <BrowseClient
        key={`${currentQuery}-${currentType}-${currentGenre}-${currentSort}`}
        initialItems={browseRes.items}
        initialNextCursor={browseRes.nextCursor}
        totalCount={browseRes.totalCount}
        genres={genres}
        currentQuery={currentQuery}
        currentType={currentType}
        currentGenre={currentGenre}
        currentSort={currentSort}
      />
    </div>
  );
}
