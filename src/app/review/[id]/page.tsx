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
  isReviewIndexable,
  createPermalinkDescription,
  buildSeoMetadata,
} from "@/features/seo/rules";
import { JsonLd, getBreadcrumbListJsonLd } from "@/features/seo/json-ld";
import { getReviewByIdForPermalink } from "@/features/reviews/queries";
import { getCommentsQuery } from "@/features/comments/queries";
import { ReviewCard } from "@/components/ui/review-card";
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

  const data = await getReviewByIdForPermalink(id, {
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

  const isIndexable = isReviewIndexable({
    masterIndexingAllowed: masterAllowed,
    permalinksEnabled: permalinksSetting.value.enabled,
    isSpoiler: data.isSpoiler,
    bodyLength: data.rawBody.length,
    author: data.author,
    title: data.title,
  });

  const authorName = data.author.displayName || `@${data.author.username}`;
  const titleText = `Review of ${data.title.name} by ${authorName} — Kanon Light`;
  const description = data.isSpoiler
    ? `Read ${authorName}'s review of ${data.title.name} on Kanon Light.`
    : createPermalinkDescription(data.rawBody, 160);

  return buildSeoMetadata({
    title: titleText,
    description,
    pathname: `/review/${data.review.id}`,
    isIndexable,
    masterIndexingAllowed: masterAllowed,
    siteUrl,
    includeImages: false,
  });
}

export default async function ReviewPermalinkPage({ params }: PageProps) {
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

  const [data, initialCommentsRes] = await Promise.all([
    getReviewByIdForPermalink(id, {
      viewerId: viewerUserId,
      viewerIsAdmin,
    }),
    getCommentsQuery({
      targetType: "review",
      targetId: id,
      limit: 10,
      viewerId: viewerUserId || null,
    }),
  ]);

  if (!data) {
    notFound();
  }

  const siteUrl = getSiteUrl() || "";
  const breadcrumbs = [
    { name: "Home", url: `${siteUrl}/` },
    { name: data.title.name, url: `${siteUrl}/title/${data.title.slug}` },
    { name: "Review", url: `${siteUrl}/review/${data.review.id}` },
  ];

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
        <Link
          href={`/title/${data.title.slug}`}
          className="hover:text-text max-w-[200px] truncate transition-colors"
        >
          {data.title.name}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-text font-medium">Review</span>
      </nav>

      {/* Back to title link */}
      <div>
        <Link
          href={`/title/${data.title.slug}`}
          className="text-muted hover:text-accent-fg inline-flex items-center gap-1.5 text-xs transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to {data.title.name}</span>
        </Link>
      </div>

      {/* Review Card with full comments section */}
      <main>
        <ReviewCard
          review={data.review}
          showTitleLink={true}
          autoOpenComments={true}
          initialComments={initialCommentsRes.items}
          initialNextCursor={initialCommentsRes.nextCursor}
          initialHasMore={initialCommentsRes.hasMore}
          isOwner={session?.user.id === data.author.id}
          currentUser={
            session
              ? {
                  id: session.user.id,
                  username: session.profile.username,
                  displayName: session.profile.displayName,
                  avatarColor: session.profile.avatarColor,
                  role: session.profile.role,
                  isSuspended: session.profile.isSuspended,
                }
              : null
          }
        />
      </main>
    </div>
  );
}
