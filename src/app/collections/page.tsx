import * as React from "react";
import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getCollectionsDirectory } from "@/features/collections/queries";
import { getBatchSocialProof } from "@/features/social-proof/queries";
import { DirectoryClient } from "@/components/collections/directory-client";
import { EmptyState } from "@/components/ui/empty-state";
import { CollectionsHubNav } from "@/components/collections/collections-hub-nav";
import { FolderHeart, AlertTriangle } from "lucide-react";
import type { MediaType } from "@/lib/types";
import type { DirectorySort } from "@/features/collections/rules";

import { getCachedSeoIndexingSetting } from "@/features/admin/settings-query";
import {
  getSiteUrl,
  isMasterIndexingAllowed,
  buildSeoMetadata,
} from "@/features/seo/rules";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const setting = await getCachedSeoIndexingSetting();
  const masterIndexingAllowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  return buildSeoMetadata({
    title: "Collections Directory — Kanon Light",
    description:
      "Discover curated anime, manga, and manhwa collections, themed watchlists, and community rankings.",
    pathname: "/collections",
    isIndexable: true,
    masterIndexingAllowed,
    siteUrl,
  });
}

interface CollectionsPageProps {
  searchParams?: Promise<{
    q?: string | string[];
    type?: string | string[];
    sort?: string | string[];
  }>;
}

const VALID_MEDIA_TYPES: MediaType[] = ["anime", "manga", "manhwa", "novel"];
const VALID_SORTS: DirectorySort[] = ["newest", "titles", "discussed"];

export default async function CollectionsDirectoryPage({
  searchParams,
}: CollectionsPageProps) {
  const resolvedParams = (await searchParams) || {};
  const session = await getCurrentUser();

  const rawQ = Array.isArray(resolvedParams.q)
    ? resolvedParams.q[0]
    : resolvedParams.q;
  const rawType = Array.isArray(resolvedParams.type)
    ? resolvedParams.type[0]
    : resolvedParams.type;
  const rawSort = Array.isArray(resolvedParams.sort)
    ? resolvedParams.sort[0]
    : resolvedParams.sort;

  const q = rawQ?.trim() || undefined;
  const mediaType = VALID_MEDIA_TYPES.includes(rawType as MediaType)
    ? (rawType as MediaType)
    : undefined;
  const sort = VALID_SORTS.includes(rawSort as DirectorySort)
    ? (rawSort as DirectorySort)
    : "newest";

  const directoryRes = await getCollectionsDirectory({
    q,
    mediaType,
    sort,
    viewerId: session?.user.id || null,
    limit: 24,
  });

  // Handle global directory disabled or DB error
  if (!directoryRes.isGlobalEnabled) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <EmptyState
          icon={directoryRes.unavailableError ? AlertTriangle : FolderHeart}
          title={
            directoryRes.unavailableError
              ? "Collections Directory Temporarily Unavailable"
              : "Collections Directory Disabled"
          }
          description={
            directoryRes.unavailableError
              ? "The public collections directory is temporarily unavailable. Please try again later."
              : "The collections directory is currently disabled by administrators."
          }
        />
      </div>
    );
  }

  const allColIds = Array.from(
    new Set([
      ...directoryRes.collections.map((c) => c.id),
      ...directoryRes.featuredCollections.map((c) => c.id),
    ])
  );

  const socialProofMap = await getBatchSocialProof({
    surface: "collection_likes",
    targetIds: allColIds,
    viewerId: session?.user.id,
    verb: "Liked",
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <CollectionsHubNav
        username={session?.profile?.username ?? null}
        className="mb-6"
      />
      <DirectoryClient
        key={`${q || ""}-${mediaType || "all"}-${sort}`}
        initialCollections={directoryRes.collections}
        featuredCollections={directoryRes.featuredCollections}
        initialNextCursor={directoryRes.nextCursor}
        initialHasMore={directoryRes.hasMore}
        currentUserId={session?.user.id || null}
        initialQuery={q || ""}
        initialMediaType={mediaType}
        initialSort={sort}
        socialProofMap={socialProofMap}
      />
    </div>
  );
}
