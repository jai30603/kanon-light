import * as React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  getCollectionDetail,
  getViewerCompletedTitleIds,
} from "@/features/collections/queries";
import { getPlatformFeatures } from "@/features/platform/config";
import { getBatchSocialProof } from "@/features/social-proof/queries";
import { CollectionClient } from "./collection-client";
import { getCachedSeoIndexingSetting } from "@/features/admin/settings-query";
import {
  getSiteUrl,
  isMasterIndexingAllowed,
  buildSeoMetadata,
  isCollectionIndexable,
  sanitizeSeoDescription,
  hasDeepLinkParams,
} from "@/features/seo/rules";
import {
  JsonLd,
  getBreadcrumbListJsonLd,
  getCollectionItemListJsonLd,
} from "@/features/seo/json-ld";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{
    comment?: string | string[];
    comments?: string | string[];
  }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const resolvedSearchParams = (await searchParams) || {};
  const hasDeepLink = hasDeepLinkParams(resolvedSearchParams);

  const siteUrl = getSiteUrl();
  const setting = await getCachedSeoIndexingSetting();
  const masterIndexingAllowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  // Evaluate public indexing eligibility using guest visibility (viewerId = null)
  const publicCollection = await getCollectionDetail(id, null, {
    viewerIsAdmin: false,
  });

  if (!publicCollection) {
    return buildSeoMetadata({
      title: "Collection Not Found — Kanon Light",
      description: "This collection is currently unavailable.",
      pathname: `/collections/${id}`,
      isIndexable: false,
      masterIndexingAllowed,
      siteUrl,
    });
  }

  const isIndexable = isCollectionIndexable(
    {
      isPublic: publicCollection.isPublic,
      directoryUnlisted: publicCollection.directoryUnlisted,
      adminHiddenFromDirectory: publicCollection.adminHiddenFromDirectory,
      itemCount: publicCollection.itemCount,
      owner: publicCollection.owner,
    },
    { hasDeepLink }
  );

  const description = sanitizeSeoDescription(
    publicCollection.description,
    `A curated collection of ${publicCollection.itemCount} anime, manga, and manhwa titles on Kanon Light.`
  );

  return buildSeoMetadata({
    title: `${publicCollection.name} — Kanon Light Collection`,
    description,
    pathname: `/collections/${publicCollection.id}`,
    isIndexable,
    masterIndexingAllowed,
    siteUrl,
  });
}

export default async function CollectionPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const resolvedSearchParams = (await searchParams) || {};
  const session = await getCurrentUser();
  const collection = await getCollectionDetail(id, session?.user.id || null, {
    viewerIsAdmin: session?.profile?.role === "admin",
  });

  if (!collection) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const hasDeepLink = hasDeepLinkParams(resolvedSearchParams);
  const isEligibleForStructuredData =
    Boolean(siteUrl) &&
    collection.isPublic &&
    !collection.directoryUnlisted &&
    !collection.adminHiddenFromDirectory &&
    !hasDeepLink;

  const socialProofMap = await getBatchSocialProof({
    surface: "collection_likes",
    targetIds: [collection.id],
    viewerId: session?.user.id,
    verb: "Liked",
  });
  const socialProof = socialProofMap[collection.id] || null;

  // "% seen": only for signed-in viewers with the switch on.
  const features = await getPlatformFeatures();
  const viewerSeenTitleIds =
    features.collectionProgress && session?.user.id
      ? await getViewerCompletedTitleIds(
          session.user.id,
          collection.items.map((i) => i.titleId)
        )
      : null;

  const currentUser = session
    ? {
        id: session.user.id,
        username: session.profile.username,
        displayName: session.profile.displayName,
        avatarColor: session.profile.avatarColor,
        role: session.profile.role,
        isSuspended: session.profile.isSuspended,
      }
    : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      {isEligibleForStructuredData && siteUrl && (
        <>
          <JsonLd
            data={getBreadcrumbListJsonLd([
              { name: "Home", url: siteUrl },
              { name: "Collections", url: `${siteUrl}/collections` },
              {
                name: collection.name,
                url: `${siteUrl}/collections/${collection.id}`,
              },
            ])}
          />
          <JsonLd
            data={getCollectionItemListJsonLd({
              name: collection.name,
              description: collection.description,
              collectionUrl: `${siteUrl}/collections/${collection.id}`,
              itemCount: collection.itemCount,
            })}
          />
        </>
      )}
      <CollectionClient
        collection={collection}
        currentUserId={session?.user.id || null}
        currentUser={currentUser}
        socialProof={socialProof}
        viewerSeenTitleIds={viewerSeenTitleIds}
      />
    </div>
  );
}
