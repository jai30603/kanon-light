import "server-only";

import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Home, ArrowLeft } from "lucide-react";

import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "@/features/admin/auth";
import {
  getCachedPermalinkPagesSetting,
  getCachedSeoIndexingSetting,
} from "@/features/admin/settings-query";
import {
  getSiteUrl,
  isMasterIndexingAllowed,
  isPostIndexable,
  createPermalinkDescription,
  buildSeoMetadata,
} from "@/features/seo/rules";
import { JsonLd, getBreadcrumbListJsonLd } from "@/features/seo/json-ld";
import { getPostByIdForPermalink } from "@/features/feed/queries";
import { ReviewPostCard } from "@/components/feed/review-post-card";
import { TextPostCard } from "@/components/feed/text-post-card";
import { CollectionPostCard } from "@/components/feed/collection-post-card";
import { VerdictSharePostCard } from "@/components/feed/verdict-share-post-card";
import { BadgePostCard } from "@/components/feed/badge-post-card";
import { isValidUuid } from "@/lib/validation/deep-links";

export const revalidate = 0;

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidUuid(id)) {
    notFound();
  }

  const permalinksSetting = await getCachedPermalinkPagesSetting();
  if (!permalinksSetting.value.enabled) {
    notFound();
  }

  const session = await getCurrentUser();
  const viewerUserId = session?.user.id;
  const viewerIsAdmin = await isAdmin(viewerUserId);

  const data = await getPostByIdForPermalink(id, {
    viewerId: viewerUserId,
    viewerIsAdmin,
  });

  if (!data) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const seoSetting = await getCachedSeoIndexingSetting();
  const masterAllowed = isMasterIndexingAllowed({
    appSettingEnabled: seoSetting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  const isIndexable = isPostIndexable({
    masterIndexingAllowed: masterAllowed,
    permalinksEnabled: permalinksSetting.value.enabled,
    postType: data.post.postType,
    bodyLength: data.rawBody?.length ?? 0,
    author: data.author,
    sharedTitle: data.sharedTitle,
    review: data.review,
    collection: data.collection,
  });

  const authorName = data.author.displayName || `@${data.author.username}`;
  const titleText = `Post by ${authorName} — Kanon Light`;

  let previewText = data.rawBody || "";
  if (!previewText && data.post.review) {
    previewText = `Review of ${data.post.review.titleName}`;
  } else if (!previewText && data.post.verdictShare) {
    previewText = `Verdict for ${data.post.verdictShare.titleName}`;
  } else if (!previewText && data.post.collection) {
    previewText = `Collection: ${data.post.collection.name}`;
  } else if (!previewText) {
    previewText = `Community post by ${authorName} on Kanon Light.`;
  }

  const description = createPermalinkDescription(previewText, 160);

  return buildSeoMetadata({
    title: titleText,
    description,
    pathname: `/post/${data.post.id}`,
    isIndexable,
    masterIndexingAllowed: masterAllowed,
    siteUrl,
    includeImages: false,
  });
}

export default async function PostPermalinkPage({ params }: PageProps) {
  const { id } = await params;
  if (!isValidUuid(id)) {
    notFound();
  }

  const permalinksSetting = await getCachedPermalinkPagesSetting();
  if (!permalinksSetting.value.enabled) {
    notFound();
  }

  const session = await getCurrentUser();
  const viewerUserId = session?.user.id;
  const viewerIsAdmin = await isAdmin(viewerUserId);

  const data = await getPostByIdForPermalink(id, {
    viewerId: viewerUserId,
    viewerIsAdmin,
  });

  if (!data) {
    notFound();
  }

  const siteUrl = getSiteUrl() || "";
  const breadcrumbs = [
    { name: "Home", url: `${siteUrl}/` },
    { name: "Kanongram", url: `${siteUrl}/kanongram` },
    { name: "Post", url: `${siteUrl}/post/${data.post.id}` },
  ];

  const currentUserId = session?.user.id;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <JsonLd data={getBreadcrumbListJsonLd(breadcrumbs)} />

      {/* Breadcrumb Navigation Bar */}
      <nav
        aria-label="Breadcrumb"
        className="text-muted flex items-center gap-1.5 text-xs"
      >
        <Link
          href="/"
          className="hover:text-text flex items-center gap-1 transition-colors"
        >
          <Home className="h-3.5 w-3.5" />
          <span>Home</span>
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link href="/kanongram" className="hover:text-text transition-colors">
          Kanongram
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-text font-medium">Post</span>
      </nav>

      {/* Back to feed link */}
      <div>
        <Link
          href="/kanongram"
          className="text-muted hover:text-accent-fg inline-flex items-center gap-1.5 text-xs transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Kanongram</span>
        </Link>
      </div>

      {/* Feed Post Card */}
      <main>
        {data.post.postType === "review" && (
          <ReviewPostCard post={data.post} currentUserId={currentUserId} />
        )}
        {data.post.postType === "text_post" && (
          <TextPostCard post={data.post} currentUserId={currentUserId} />
        )}
        {data.post.postType === "collection_share" && (
          <CollectionPostCard post={data.post} currentUserId={currentUserId} />
        )}
        {data.post.postType === "verdict_share" && (
          <VerdictSharePostCard
            post={data.post}
            currentUserId={currentUserId}
          />
        )}
        {data.post.postType === "badge" && <BadgePostCard post={data.post} />}
      </main>
    </div>
  );
}
