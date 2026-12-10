import * as React from "react";
import Link from "next/link";
import { ArrowRight, PartyPopper } from "lucide-react";
import { SectionHeading } from "@/components/platform/section-heading";
import { PosterRail } from "@/components/platform/poster-rail";
import { PosterTile } from "@/components/platform/poster-tile";
import { UserAvatar } from "@/components/ui/avatar";
import { VerdictBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { Button } from "@/components/ui/button";
import type {
  ForYouItem,
  FreshVerdict,
  FriendsWatchingItem,
  ProgressItem,
} from "@/features/discovery/queries";

export interface PersonalRowsProps {
  showWelcome: boolean;
  welcomeRatings: number;
  continueWatching: ProgressItem[];
  forYou: ForYouItem[];
  freshVerdicts: FreshVerdict[];
  friendsWatching: FriendsWatchingItem[];
}

const viewAll = (href: string, label = "View all") => (
  <Link
    href={href}
    className="text-accent-fg inline-flex min-h-11 items-center gap-1 text-xs font-semibold hover:underline sm:min-h-0"
  >
    {label} <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
  </Link>
);

function progressText(item: ProgressItem): string | undefined {
  if (item.progress === null) return undefined;
  const unit = item.title.type === "anime" ? "Ep" : "Ch";
  return item.total
    ? `${unit} ${item.progress} of ${item.total}`
    : `${unit} ${item.progress}`;
}

function timeAgo(iso: string): string {
  const mins = Math.max(
    1,
    Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  );
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

/** Signed-in home rows. Each row hides itself when empty. */
export function PersonalRows({
  showWelcome,
  welcomeRatings,
  continueWatching,
  forYou,
  freshVerdicts,
  friendsWatching,
}: PersonalRowsProps) {
  return (
    <>
      {showWelcome && (
        <section
          aria-labelledby="welcome-banner-heading"
          className="glass glow-soft border-border-hover relative flex flex-col gap-4 overflow-hidden rounded-[var(--radius-hero)] border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div
            aria-hidden="true"
            className="bg-gradient-brand pointer-events-none absolute -bottom-20 -left-20 h-48 w-48 rounded-full opacity-20 blur-3xl"
          />
          <div className="relative flex items-start gap-4">
            <span className="bg-gradient-brand text-primary-foreground flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
              <PartyPopper aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="welcome-banner-heading"
                className="font-heading text-text text-lg font-bold"
              >
                Make Kanon Light yours
              </h2>
              <p className="text-text-secondary text-sm">
                Rate 10 titles you&apos;ve seen and we&apos;ll find your taste
                matches and picks.{" "}
                {welcomeRatings > 0 ? `${welcomeRatings} done so far.` : ""}
              </p>
            </div>
          </div>
          <Button asChild className="glow-primary relative rounded-full">
            <Link href="/welcome">Start the quiz</Link>
          </Button>
        </section>
      )}

      {continueWatching.length > 0 && (
        <section
          aria-labelledby="continue-heading"
          className="reveal space-y-4"
        >
          <SectionHeading
            id="continue-heading"
            eyebrow="Pick up where you left off"
            title="Continue watching & reading"
            action={viewAll("/library")}
          />
          <PosterRail label="Continue watching and reading">
            {continueWatching.map((item) => (
              <PosterTile
                key={item.title.id}
                title={item.title}
                progress={
                  item.progress !== null && item.total
                    ? item.progress / item.total
                    : null
                }
                progressLabel={progressText(item)}
                caption={progressText(item)}
              />
            ))}
          </PosterRail>
        </section>
      )}

      {forYou.length > 0 && (
        <section aria-labelledby="for-you-heading" className="reveal space-y-4">
          <SectionHeading
            id="for-you-heading"
            eyebrow="For You"
            title="Picked from your verdicts"
            action={viewAll("/for-you", "More picks")}
          />
          <PosterRail label="Recommended for you">
            {forYou.map((item) => (
              <PosterTile
                key={item.title.id}
                title={item.title}
                caption={
                  item.reason === "taste"
                    ? `Loved by ${item.recommenders} with your taste`
                    : "From genres you love"
                }
              />
            ))}
          </PosterRail>
        </section>
      )}

      {freshVerdicts.length > 0 && (
        <section
          aria-labelledby="fresh-verdicts-heading"
          className="reveal space-y-4"
        >
          <SectionHeading
            id="fresh-verdicts-heading"
            eyebrow="From people you follow"
            title="Fresh verdicts"
          />
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {freshVerdicts.slice(0, 9).map((v) => (
              <li key={`${v.userId}-${v.title.id}`}>
                <div className="glass flex items-center gap-3 rounded-[var(--radius-row)] border p-3">
                  <Link
                    href={`/title/${v.title.slug}`}
                    className="focus-visible:ring-ring w-12 shrink-0 rounded-lg focus:outline-none focus-visible:ring-2"
                    aria-label={v.title.title}
                  >
                    <GeneratedCover
                      id={v.title.id}
                      title={v.title.title}
                      type={v.title.type}
                      coverUrl={v.title.coverUrl}
                      size="responsive"
                      aspectRatio="poster"
                      showTypeBadge={false}
                      showDetails={false}
                    />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <UserAvatar
                        name={v.displayName || v.username}
                        username={v.username}
                        avatarColor={v.avatarColor}
                        size="xs"
                      />
                      <Link
                        href={`/u/${v.username}`}
                        className="text-text-soft truncate text-xs font-semibold hover:underline"
                      >
                        {v.displayName || v.username}
                      </Link>
                      <span className="text-muted ml-auto shrink-0 text-[11px] tabular-nums">
                        {timeAgo(v.at)}
                      </span>
                    </div>
                    <Link
                      href={`/title/${v.title.slug}`}
                      className="text-text hover:text-accent-fg block truncate text-sm font-semibold transition-colors"
                    >
                      {v.title.title}
                    </Link>
                    <VerdictBadge verdict={v.verdict} size="sm" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {friendsWatching.length > 0 && (
        <section
          aria-labelledby="friends-watching-heading"
          className="reveal space-y-4"
        >
          <SectionHeading
            id="friends-watching-heading"
            eyebrow="Right now"
            title="Friends are watching"
          />
          <PosterRail label="What people you follow are watching">
            {friendsWatching.map((item) => (
              <PosterTile
                key={item.title.id}
                title={item.title}
                caption={`${item.friends} ${item.friends === 1 ? "friend" : "friends"} on it`}
              />
            ))}
          </PosterRail>
        </section>
      )}
    </>
  );
}
