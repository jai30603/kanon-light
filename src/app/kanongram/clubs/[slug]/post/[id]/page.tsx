import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import {
  getClubBySlug,
  getClubPost,
  getClubReplies,
} from "@/features/clubs/queries";
import { FeatureOff } from "@/components/platform/feature-off";
import { ClubPostCard, ClubReplies } from "@/components/clubs/club-posts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Club discussion — Kanongram",
  robots: { index: false, follow: false },
};

export default async function ClubPostPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const features = await getPlatformFeatures();
  if (!features.clubs) return <FeatureOff name="Clubs" />;

  const { slug, id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;
  const viewerIsAdmin = session?.profile.role === "admin";

  const club = await getClubBySlug(slug, viewerId, viewerIsAdmin);
  if (!club) notFound();
  const post = await getClubPost(id, viewerId);
  if (!post || post.clubId !== club.id) notFound();
  const replies = await getClubReplies(post.id, viewerId);
  const viewer = {
    id: viewerId,
    role: club.viewerRole,
    isAdmin: viewerIsAdmin,
  };

  return (
    <div className="animate-fade-up mx-auto max-w-3xl space-y-5 px-4 pt-4 pb-16 sm:px-6">
      <Link
        href={`/kanongram/clubs/${club.slug}`}
        className="text-text-secondary hover:text-text inline-flex items-center gap-1 text-sm font-semibold"
      >
        <ChevronLeft aria-hidden="true" className="h-4 w-4" /> {club.name}
      </Link>
      <ClubPostCard
        post={post}
        clubSlug={club.slug}
        viewer={viewer}
        linkToThread={false}
      />
      <h2 className="font-heading text-text text-lg font-bold">
        {post.replyCount} {post.replyCount === 1 ? "reply" : "replies"}
      </h2>
      <ClubReplies postId={post.id} replies={replies} viewer={viewer} />
    </div>
  );
}
