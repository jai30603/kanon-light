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
    chat?: string;
    view?: string;
    feed?: string;
    postType?: string;
  }>;
}

import {
  listConversations,
  listMessageRequests,
} from "@/features/chats/queries";
import { listNews } from "@/features/news/queries";
import { getSuggestedProfiles } from "@/features/follows/queries";
import { isAdmin } from "@/features/admin/auth";
import { validateDeepLinkParam } from "@/lib/validation/deep-links";
import { isKanongramTabAllowed } from "@/features/navigation/rules";
import { getAppSetting } from "@/features/admin/settings-query";
import { hasAcceptedFollows } from "@/features/feed/queries";
import {
  resolveFeedTab,
  type FeedPostTypeFilter,
} from "@/features/feed/rules";
import { logger } from "@/lib/logger";

export default async function KanongramPage({
  searchParams,
}: KanongramPageProps) {
  const params = await searchParams;
  const session = await getCurrentUser();
  const isAuthenticated = Boolean(session?.user);
  const targetChatId = validateDeepLinkParam(params.chat);

  let initialTab =
    params.view === "requests"
      ? "chats"
      : targetChatId
        ? "chats"
        : params.tab || "community";

  // Server-side guest fallback: redirect chats/people tabs to community for logged-out visitors
  if (!isAuthenticated && !isKanongramTabAllowed(initialTab, false)) {
    initialTab = "community";
  }

  const initialSubTab = params.view === "requests" ? "requests" : "chats";
  const currentTrailerType = params.type || "all";
  const showDevBanner = isDevUnpublishedMode();
  const isUserAnAdmin = session?.user ? await isAdmin(session.user.id) : false;

  // Resolve whether user has accepted follows & whether following tab is enabled
  const [followingTabSetting, userHasFollows] = await Promise.all([
    getAppSetting<{ enabled: boolean }>("feed_following_tab_enabled", {
      enabled: true,
    }),
    isAuthenticated && session?.user.id
      ? hasAcceptedFollows(session.user.id)
      : Promise.resolve(false),
  ]);

  const initialFeedTab = resolveFeedTab({
    requestedTab: params.feed,
    isAuthenticated,
    hasAcceptedFollows: userHasFollows,
    followingTabEnabled: followingTabSetting.value.enabled,
  });

  const rawPostType = params.postType?.toLowerCase();
  const initialPostType: FeedPostTypeFilter =
    rawPostType === "text_post" ||
    rawPostType === "review" ||
    rawPostType === "collection"
      ? rawPostType
      : "all";

  const [
    feedData,
    trailersData,
    newReleasesData,
    conversationsData,
    requestsData,
    newsData,
    suggestedUsersData,
  ] = await Promise.all([
    getGlobalFeed({
      limit: 20,
      viewerId: session?.user.id || null,
      feedTab: initialFeedTab,
      postType: initialPostType,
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
    listNews({ limit: 20 }).catch((err) => {
      logger.warn("Failed to load news (table may not be migrated yet)", err);
      return { items: [], nextCursor: null, hasMore: false };
    }),
    isAuthenticated && session?.user.id
      ? getSuggestedProfiles(session.user.id, 5)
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
            initialTab === "news" ||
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
          initialNewsData={newsData}
          suggestedUsers={suggestedUsersData}
          isAdmin={isUserAnAdmin}
          initialChatId={targetChatId}
          initialSubTab={initialSubTab}
          initialFeedTab={initialFeedTab}
          initialPostType={initialPostType}
          followingTabEnabled={followingTabSetting.value.enabled}
        />
      </div>
    </div>
  );
}
