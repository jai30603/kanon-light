import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronLeft, ShieldCheck, Users2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getClubBySlug, getClubPosts } from "@/features/clubs/queries";
import { FeatureOff } from "@/components/platform/feature-off";
import { KanongramSpaces } from "@/components/kanongram/kanongram-spaces";
import {
  ClubAdminHideButton,
  ClubJoinButton,
} from "@/components/clubs/club-membership";
import { ClubPostCard, ClubPostComposer } from "@/components/clubs/club-posts";
import { EmptyState } from "@/components/ui/empty-state";
import { UserAvatar } from "@/components/ui/avatar";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { formatCompactCount } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const features = await getPlatformFeatures();
  const club = features.clubs ? await getClubBySlug(slug, null, false) : null;
  if (!club) return { title: "Club — Kanongram", robots: { index: false } };
  return {
    title: `${club.name} — Kanongram Clubs`,
    description:
      club.description || `A Kanongram club with ${club.memberCount} members.`,
    robots: { index: false, follow: false },
  };
}

export default async function ClubPage({ params }: { params: Params }) {
  const features = await getPlatformFeatures();
  if (!features.clubs) return <FeatureOff name="Clubs" />;

  const { slug } = await params;
  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;
  const viewerIsAdmin = session?.profile.role === "admin";

  const club = await getClubBySlug(slug, viewerId, viewerIsAdmin);
  if (!club) notFound();
  const posts = await getClubPosts(club.id, viewerId, 50);
  const viewer = {
    id: viewerId,
    role: club.viewerRole,
    isAdmin: viewerIsAdmin,
  };

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-6 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <KanongramSpaces active="clubs" />
      <Link
        href="/kanongram/clubs"
        className="text-text-secondary hover:text-text inline-flex items-center gap-1 text-sm font-semibold"
      >
        <ChevronLeft aria-hidden="true" className="h-4 w-4" /> All clubs
      </Link>

      <header className="glass relative overflow-hidden rounded-[var(--radius-hero)] border p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="bg-gradient-brand pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full opacity-20 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end">
          <div className="w-24 shrink-0">
            {club.topic ? (
              <GeneratedCover
                id={club.topic.id}
                title={club.topic.title}
                type={club.topic.type}
                coverUrl={club.topic.coverUrl}
                size="responsive"
                className="shadow-md"
              />
            ) : (
              <div className="bg-gradient-brand text-primary-foreground font-heading glow-soft flex aspect-[2/3] w-full items-center justify-center rounded-[var(--radius-poster)] text-4xl font-black">
                {club.name.slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <span className="eyebrow">Public club</span>
            <h1 className="font-heading text-text text-2xl font-black tracking-tight sm:text-3xl">
              {club.name}
            </h1>
            {club.description && (
              <p className="text-text-secondary mt-1 max-w-2xl text-sm">
                {club.description}
              </p>
            )}
            <p className="text-muted mt-2 flex items-center gap-1 text-xs tabular-nums">
              <Users2 aria-hidden="true" className="h-3.5 w-3.5" />
              {formatCompactCount(club.memberCount)}{" "}
              {club.memberCount === 1 ? "member" : "members"} ·{" "}
              {formatCompactCount(club.postCount)} posts
              {club.adminHidden && (
                <span className="text-danger ml-2 font-semibold">
                  Hidden by an admin
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ClubJoinButton clubId={club.id} role={club.viewerRole} />
            {viewerIsAdmin && (
              <ClubAdminHideButton clubId={club.id} hidden={club.adminHidden} />
            )}
          </div>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <main className="min-w-0 space-y-4">
          {club.viewerRole ? (
            <ClubPostComposer clubId={club.id} />
          ) : (
            <p className="glass text-text-secondary rounded-[var(--radius-card)] border p-4 text-sm">
              Join the club to start a discussion.
            </p>
          )}
          {posts.length === 0 ? (
            <EmptyState
              icon={Users2}
              title="No posts yet"
              description="Kick things off with the first discussion."
            />
          ) : (
            posts.map((p) => (
              <ClubPostCard
                key={p.id}
                post={p}
                clubSlug={club.slug}
                viewer={viewer}
              />
            ))
          )}
        </main>

        <aside className="space-y-4">
          {club.rules.length > 0 && (
            <section
              aria-labelledby="club-rules"
              className="glass rounded-[var(--radius-card)] border p-5"
            >
              <h2
                id="club-rules"
                className="font-heading text-text text-base font-bold"
              >
                Club rules
              </h2>
              <ol className="text-text-secondary mt-3 list-decimal space-y-1.5 pl-5 text-sm">
                {club.rules.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ol>
            </section>
          )}
          {club.staff.length > 0 && (
            <section
              aria-labelledby="club-staff"
              className="glass rounded-[var(--radius-card)] border p-5"
            >
              <h2
                id="club-staff"
                className="font-heading text-text flex items-center gap-2 text-base font-bold"
              >
                <ShieldCheck
                  aria-hidden="true"
                  className="text-accent-fg h-4 w-4"
                />
                Owner and moderators
              </h2>
              <ul className="mt-3 space-y-2">
                {club.staff.map((s) => (
                  <li key={s.id} className="flex items-center gap-2.5">
                    <UserAvatar
                      username={s.username}
                      avatarColor={s.avatarColor}
                      size="sm"
                    />
                    <Link
                      href={`/u/${s.username}`}
                      className="text-text min-w-0 truncate text-sm font-semibold hover:underline"
                    >
                      {s.displayName || `@${s.username}`}
                    </Link>
                    <span className="text-muted ml-auto text-xs capitalize">
                      {s.role}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {club.topic && (
            <Link
              href={`/title/${club.topic.slug}`}
              className="glass text-text hover:text-accent-fg block rounded-[var(--radius-card)] border p-4 text-sm font-semibold"
            >
              About {club.topic.title} →
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
