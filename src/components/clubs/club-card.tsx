import * as React from "react";
import Link from "next/link";
import { MessageSquare, Users2 } from "lucide-react";
import type { ClubSummary } from "@/features/clubs/queries";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { formatCompactCount, formatRelativeTime } from "@/lib/utils";

/** Directory card for one club. Server component. */
export function ClubCard({ club }: { club: ClubSummary }) {
  return (
    <Link
      href={`/kanongram/clubs/${club.slug}`}
      className="glass group focus-visible:ring-ring flex gap-4 rounded-[var(--radius-card)] border p-4 transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="w-16 shrink-0">
        {club.topic ? (
          <GeneratedCover
            id={club.topic.id}
            title={club.topic.title}
            type={club.topic.type}
            coverUrl={club.topic.coverUrl}
            size="responsive"
          />
        ) : (
          <div className="bg-gradient-brand text-primary-foreground font-heading flex aspect-[2/3] w-full items-center justify-center rounded-[var(--radius-poster)] text-2xl font-black">
            {club.name.slice(0, 1).toUpperCase()}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-heading text-text group-hover:text-accent-fg line-clamp-1 text-base font-bold">
            {club.name}
          </h3>
          {club.viewerRole && (
            <span className="bg-accent-soft text-accent-fg shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize">
              {club.viewerRole === "member" ? "Joined" : club.viewerRole}
            </span>
          )}
        </div>
        {club.description && (
          <p className="text-text-secondary mt-1 line-clamp-2 text-sm">
            {club.description}
          </p>
        )}
        <p className="text-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Users2 aria-hidden="true" className="h-3.5 w-3.5" />
            {formatCompactCount(club.memberCount)}{" "}
            {club.memberCount === 1 ? "member" : "members"}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
            {formatCompactCount(club.postCount)} posts
          </span>
          {club.lastPostAt && (
            <span>Active {formatRelativeTime(club.lastPostAt)}</span>
          )}
        </p>
      </div>
    </Link>
  );
}
