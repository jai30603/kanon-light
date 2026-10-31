import * as React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getCollectionDetail } from "@/features/collections/queries";
import { getBatchSocialProof } from "@/features/social-proof/queries";
import { CollectionClient } from "./collection-client";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const session = await getCurrentUser();
  const collection = await getCollectionDetail(id, session?.user.id || null, {
    viewerIsAdmin: session?.profile?.role === "admin",
  });

  if (!collection) {
    return { title: "Collection Not Found — Kanon Light" };
  }

  return {
    title: `${collection.name} — Kanon Light Collection`,
    description:
      collection.description ||
      `A curated collection of ${collection.itemCount} anime, manga, and manhwa titles by ${collection.owner.username}.`,
  };
}

export default async function CollectionPage({ params }: PageProps) {
  const { id } = await params;
  const session = await getCurrentUser();
  const collection = await getCollectionDetail(id, session?.user.id || null, {
    viewerIsAdmin: session?.profile?.role === "admin",
  });

  if (!collection) {
    notFound();
  }

  const socialProofMap = await getBatchSocialProof({
    surface: "collection_likes",
    targetIds: [collection.id],
    viewerId: session?.user.id,
    verb: "Liked",
  });
  const socialProof = socialProofMap[collection.id] || null;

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
      <CollectionClient
        collection={collection}
        currentUserId={session?.user.id || null}
        currentUser={currentUser}
        socialProof={socialProof}
      />
    </div>
  );
}
