import type { Metadata } from "next";
import {
  browseTitles,
  getGenres,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { BrowseClient } from "./browse-client";
import { DevBanner } from "@/components/layout/dev-banner";
import type { MediaType } from "@/lib/types";
import { getAppSetting } from "@/features/admin/settings-query";
import {
  getSiteUrl,
  isMasterIndexingAllowed,
  buildSeoMetadata,
} from "@/features/seo/rules";

export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const setting = await getAppSetting<{ enabled: boolean }>(
    "seo_indexing_enabled",
    { enabled: false }
  );
  const masterIndexingAllowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  return buildSeoMetadata({
    title: "Browse Anime, Manga & Manhwa — Kanon Light",
    description:
      "Explore and filter thousands of anime, manga, and manhwa titles by format, genre, and score on Kanon Light.",
    pathname: "/browse",
    isIndexable: true,
    masterIndexingAllowed,
    siteUrl,
  });
}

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
