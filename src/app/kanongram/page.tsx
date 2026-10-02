import * as React from "react";
import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getGlobalFeed } from "@/features/feed/queries";
import {
  listTitlesWithTrailers,
  listNewReleaseTrailers,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { KanongramClient } from "./kanongram-client";
import { DevBanner } from "@/components/layout/dev-banner";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kanongram — Kanon Light",
  description:
    "Social hub for anime, manga, and manhwa fans: community updates, reviews, timeline verdicts, trailers, collections, and member discovery.",
};

interface KanongramPageProps {
  searchParams: Promise<{
    tab?: string;
    type?: string;
    cursor?: string;
  }>;
}

import {
  listConversations,
  listMessageRequests,
} from "@/features/chats/queries";

export default async function KanongramPage({
  searchParams,
}: KanongramPageProps) {
  const params = await searchParams;
  const session = await getCurrentUser();
  const initialTab = params.tab || "community";
  const currentTrailerType = params.type || "all";
  const showDevBanner = isDevUnpublishedMode();

  const [
    feedData,
    trailersData,
    newReleasesData,
    conversationsData,
    requestsData,
  ] = await Promise.all([
    getGlobalFeed({
      limit: 20,
      viewerId: session?.user.id || null,
    }),
    listTitlesWithTrailers({
      type:
        currentTrailerType !== "all"
          ? (currentTrailerType as MediaType)
          : undefined,
      cursor: params.cursor,
      limit: 16,
    }),
    listNewReleaseTrailers(
      currentTrailerType !== "all"
        ? (currentTrailerType as MediaType)
        : undefined,
      8
    ),
    session?.user.id ? listConversations(session.user.id) : Promise.resolve([]),
    session?.user.id
      ? listMessageRequests(session.user.id)
      : Promise.resolve([]),
  ]);

  return (
    <div className="bg-background w-full flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <DevBanner
        show={showDevBanner}
        attribution="Data via Jikan / MyAnimeList (development only)"
      />
      <div className="mx-auto max-w-7xl">
        <KanongramClient
          initialData={feedData}
          currentUserId={session?.user.id || null}
          initialTab={
            initialTab === "people" ||
            initialTab === "trailers" ||
            initialTab === "chats"
              ? initialTab
              : "community"
          }
          trailersData={trailersData}
          newReleases={newReleasesData}
          currentTrailerType={currentTrailerType}
          initialConversations={conversationsData}
          initialRequests={requestsData}
        />
      </div>
    </div>
  );
}
