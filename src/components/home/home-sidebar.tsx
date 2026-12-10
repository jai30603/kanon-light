import Link from "next/link";
import {
  ChevronRight,
  FolderPlus,
  Flame,
  PenLine,
  Sparkles,
  Star,
  UserPlus,
  Zap,
} from "lucide-react";
import type { Title } from "@/lib/types";
import type { NewsItemDTO } from "@/features/news/queries";
import type { HomeUserCounts } from "@/features/profile/queries";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { TitleStatusLabel } from "@/components/ui/title-card";
import { safeExternalHref } from "@/lib/urls";

const panel =
  "border-border bg-surface rounded-[var(--radius-card)] border p-5";

export interface HomeSidebarProps {
  viewer: {
    username: string;
    displayName: string | null;
    avatarColor: string;
    counts: HomeUserCounts;
  } | null;
  topPublishing: Title[];
  news: NewsItemDTO[];
}

/** Right column: welcome, Taste Circle, quick actions, ranked list, headlines. */
export function HomeSidebar({ viewer, topPublishing, news }: HomeSidebarProps) {
  return (
    <aside aria-label="Your Kanon Light" className="space-y-4">
      {viewer ? <WelcomeCard viewer={viewer} /> : <GuestCard />}

      {viewer && (
        <Link
          href="/taste"
          className="group border-border bg-surface hover:border-border-hover focus-visible:ring-ring flex items-center gap-4 rounded-[var(--radius-card)] border p-5 transition-colors focus:outline-none focus-visible:ring-2"
        >
          <span className="bg-accent-soft text-accent-fg flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
            <Sparkles aria-hidden="true" className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="font-heading text-text block text-sm font-bold">
              Taste Circle
            </span>
            <span className="text-muted block text-xs">
              Find people who rate like you do.
            </span>
          </span>
          <ChevronRight
            aria-hidden="true"
            className="text-muted group-hover:text-accent-fg h-4 w-4 shrink-0 transition-colors"
          />
        </Link>
      )}

      <section aria-labelledby="quick-actions-heading" className={panel}>
        <h2
          id="quick-actions-heading"
          className="font-heading text-text mb-3 flex items-center gap-2 text-sm font-bold"
        >
          <Zap aria-hidden="true" className="text-accent-fg h-4 w-4" />
          Quick actions
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {[
            { href: "/browse", label: "Rate a title", icon: Star },
            { href: "/browse", label: "Write a review", icon: PenLine },
            { href: "/collections", label: "Collections", icon: FolderPlus },
            { href: "/taste", label: "Taste matches", icon: UserPlus },
          ].map(({ href, label, icon: Icon }) => (
            <Link
              key={label}
              href={href}
              className="border-border bg-surface-2/60 text-text-soft hover:border-border-hover hover:text-accent-fg focus-visible:ring-ring flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-center text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2"
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </div>
      </section>

      {topPublishing.length > 0 && (
        <section aria-labelledby="top-publishing-heading" className={panel}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2
              id="top-publishing-heading"
              className="font-heading text-text flex items-center gap-2 text-sm font-bold"
            >
              <Flame aria-hidden="true" className="text-accent-fg h-4 w-4" />
              Top publishing now
            </h2>
            <Link
              href="/browse?type=manga&sort=popularity"
              className="text-text-secondary hover:text-accent-fg text-xs font-semibold"
            >
              More
            </Link>
          </div>
          <ol className="space-y-1">
            {topPublishing.map((t, i) => (
              <li key={t.id}>
                <Link
                  href={`/title/${t.slug}`}
                  className="group hover:bg-surface-2/70 focus-visible:ring-ring flex items-center gap-3 rounded-xl p-1.5 transition-colors focus:outline-none focus-visible:ring-2"
                >
                  <span className="text-muted w-5 shrink-0 text-center font-mono text-xs font-black tabular-nums">
                    {i + 1}
                  </span>
                  <GeneratedCover
                    id={t.id}
                    title={t.title}
                    type={t.type}
                    coverUrl={t.coverImageUrl}
                    size="xs"
                    aspectRatio="poster"
                    showTypeBadge={false}
                    showDetails={false}
                    className="h-12 w-8 shrink-0 rounded-md"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="text-text group-hover:text-accent-fg line-clamp-1 text-xs font-semibold transition-colors">
                      {t.title}
                    </span>
                    <span className="text-muted flex items-center gap-1.5 text-[11px] capitalize">
                      {t.type}
                      <TitleStatusLabel status={t.status} type={t.type} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {news.length > 3 && (
        <section aria-labelledby="happening-heading" className={panel}>
          <h2
            id="happening-heading"
            className="font-heading text-text mb-3 flex items-center gap-2 text-sm font-bold"
          >
            <Flame aria-hidden="true" className="text-accent-fg h-4 w-4" />
            What&apos;s happening
          </h2>
          <ul className="space-y-2.5">
            {news.slice(3, 7).map((item) => {
              const href = safeExternalHref(item.sourceUrl);
              return (
                <li key={item.id} className="flex gap-2.5 text-xs">
                  <span
                    aria-hidden="true"
                    className="bg-accent-fg mt-1.5 size-1.5 shrink-0 rounded-full"
                  />
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer nofollow ugc"
                      className="text-text-soft hover:text-accent-fg line-clamp-2 transition-colors"
                    >
                      {item.headline}
                    </a>
                  ) : (
                    <span className="text-text-soft line-clamp-2">
                      {item.headline}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </aside>
  );
}

function WelcomeCard({
  viewer,
}: {
  viewer: NonNullable<HomeSidebarProps["viewer"]>;
}) {
  const name = viewer.displayName || viewer.username;
  const stats = [
    { label: "Ratings", value: viewer.counts.ratings },
    { label: "Reviews", value: viewer.counts.reviews },
    { label: "Collections", value: viewer.counts.collections },
  ];
  return (
    <section
      aria-label="Welcome back"
      className="glass border-border relative overflow-hidden rounded-[var(--radius-card)] border p-5"
    >
      <div
        aria-hidden="true"
        className="bg-gradient-brand pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full opacity-20 blur-3xl"
      />
      <Link
        href={`/u/${viewer.username}`}
        className="group relative flex items-center gap-3"
      >
        <UserAvatar
          name={name}
          username={viewer.username}
          avatarColor={viewer.avatarColor}
          size="lg"
        />
        <span className="min-w-0">
          <span className="text-muted block text-xs">Welcome back,</span>
          <span className="font-heading text-text group-hover:text-accent-fg block truncate text-lg font-bold transition-colors">
            {name}
          </span>
        </span>
      </Link>
      <dl className="divide-border relative mt-4 grid grid-cols-3 divide-x text-center">
        {stats.map((s) => (
          <div key={s.label} className="px-1">
            <dd className="font-heading text-text text-lg font-black tabular-nums">
              {s.value.toLocaleString("en-US")}
            </dd>
            <dt className="text-muted text-[11px]">{s.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

function GuestCard() {
  return (
    <section
      aria-labelledby="guest-card-heading"
      className="glass glow-soft border-border-hover relative overflow-hidden rounded-[var(--radius-card)] border p-5"
    >
      <h2
        id="guest-card-heading"
        className="font-heading text-text text-lg font-bold"
      >
        Rate, track and share
      </h2>
      <p className="text-text-secondary mt-1 text-sm">
        Give verdicts, keep a library and find people with your taste.
      </p>
      <div className="mt-4 flex gap-2">
        <Button asChild variant="primary" size="sm">
          <Link href="/signup">Sign up</Link>
        </Button>
        <Button asChild variant="secondary" size="sm">
          <Link href="/login">Log in</Link>
        </Button>
      </div>
    </section>
  );
}
