"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Trash2 } from "lucide-react";
import type { VibeItem } from "@/features/vibe/queries";
import { adminRemoveVibeAction } from "@/features/vibe/actions";
import { moodMeta } from "@/features/vibe/moods";
import { useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/avatar";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn, formatRelativeTime } from "@/lib/utils";

export function VibeCard({
  vibe,
  viewerIsAdmin,
}: {
  vibe: VibeItem;
  viewerIsAdmin: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const mood = moodMeta(vibe.mood);

  async function remove() {
    if (!window.confirm("Remove this vibe?")) return;
    const res = await adminRemoveVibeAction({ userId: vibe.userId });
    if (!res.success) {
      toast({ title: res.error || "Couldn't remove", type: "danger" });
      return;
    }
    router.refresh();
  }

  return (
    <article
      className={cn(
        "glass flex gap-4 rounded-[var(--radius-card)] border p-4",
        vibe.isViewer && "border-primary/50"
      )}
    >
      <div className="relative shrink-0">
        <UserAvatar
          username={vibe.username}
          avatarColor={vibe.avatarColor}
          size="lg"
        />
        <span
          aria-hidden="true"
          className="bg-elevated border-border absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border text-base"
        >
          {mood.emoji}
        </span>
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm">
          <Link
            href={`/u/${vibe.username}`}
            className="text-text font-semibold hover:underline"
          >
            {vibe.isViewer ? "You" : vibe.displayName || `@${vibe.username}`}
          </Link>{" "}
          <span className="text-text-secondary">
            {vibe.isViewer ? "are" : "is"} feeling{" "}
            <span className="text-accent-fg font-semibold">
              {mood.label.toLowerCase()}
            </span>
          </span>
        </p>
        {vibe.note && <p className="text-text text-sm">{vibe.note}</p>}
        <p className="text-muted flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span>{formatRelativeTime(vibe.createdAt)}</span>
          {vibe.areaLabel && (
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden="true" className="h-3 w-3" />
              {vibe.areaLabel}
            </span>
          )}
          {vibe.isFollowed && <span>You follow</span>}
          {viewerIsAdmin && !vibe.isViewer && (
            <button
              type="button"
              onClick={remove}
              className="hover:text-danger focus-visible:ring-ring inline-flex items-center gap-1 rounded-full focus:outline-none focus-visible:ring-2"
            >
              <Trash2 aria-hidden="true" className="h-3 w-3" /> Remove
            </button>
          )}
        </p>
      </div>
      {vibe.title && (
        <Link
          href={`/title/${vibe.title.slug}`}
          className="focus-visible:ring-ring w-14 shrink-0 rounded-lg focus:outline-none focus-visible:ring-2"
          aria-label={`Watching ${vibe.title.title}`}
          title={vibe.title.title}
        >
          <GeneratedCover
            id={vibe.title.id}
            title={vibe.title.title}
            type={vibe.title.type}
            coverUrl={vibe.title.coverUrl}
            size="responsive"
          />
        </Link>
      )}
    </article>
  );
}
