"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { VerdictSelector } from "@/components/ui/verdict-selector";
import { rateTitleAction } from "@/features/ratings/actions";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";
import type { UnratedTitleItem } from "@/features/taste/queries";
import type { VerdictLevel } from "@/lib/verdict-config";

export interface RatingPickerProps {
  titles: UnratedTitleItem[];
  onRated?: (titleId: string, verdict: VerdictLevel) => void;
}

export function RatingPicker({ titles, onRated }: RatingPickerProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [ratedMap, setRatedMap] = React.useState<Record<string, VerdictLevel>>(
    {}
  );
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  const handleRate = async (titleId: string, verdict: VerdictLevel) => {
    requireAuth(async () => {
      setPendingId(titleId);
      setRatedMap((prev) => ({ ...prev, [titleId]: verdict }));

      try {
        const res = await rateTitleAction({ titleId, verdict });
        if (res.success) {
          toast({
            title: "Rating saved",
            description:
              "Your progress toward unlocking Taste Circle has updated.",
            type: "success",
          });
          if (onRated) {
            onRated(titleId, verdict);
          }
          router.refresh();
        } else {
          // Rollback on failure
          setRatedMap((prev) => {
            const next = { ...prev };
            delete next[titleId];
            return next;
          });
          toast({
            title: "Could not save rating",
            description: res.error || "Please try again.",
            type: "danger",
          });
        }
      } catch {
        setRatedMap((prev) => {
          const next = { ...prev };
          delete next[titleId];
          return next;
        });
        toast({
          title: "Could not save rating",
          description: "An unexpected error occurred. Please try again.",
          type: "danger",
        });
      } finally {
        setPendingId(null);
      }
    });
  };

  if (titles.length === 0) {
    return (
      <div className="bg-surface-2 border-border text-text-secondary rounded-[var(--radius-card)] border p-6 text-center text-sm">
        No unrated titles found for this filter. Try another category or{" "}
        <Link
          href="/browse"
          className="text-accent-fg font-medium hover:underline"
        >
          browse the catalog
        </Link>
        .
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4"
      aria-label="Titles to rate"
    >
      {titles.map((title) => {
        const isPending = pendingId === title.id;
        const currentVerdict = ratedMap[title.id] ?? null;

        return (
          <div
            key={title.id}
            className={`bg-surface-2 border-border hover:border-border/80 flex flex-col gap-2.5 rounded-[var(--radius-card)] border p-3 transition-colors ${
              isPending ? "pointer-events-none opacity-70" : ""
            }`}
          >
            {/* Poster cover link */}
            <Link
              href={`/title/${title.slug}`}
              className="group focus-visible:ring-ring block overflow-hidden rounded-xl focus:outline-none focus-visible:ring-2"
              aria-label={title.title}
            >
              <GeneratedCover
                id={title.id}
                title={title.title}
                type={title.type}
                year={title.year}
                format={title.format}
                coverUrl={title.coverImageUrl}
                size="responsive"
                aspectRatio="poster"
                showTypeBadge
              />
            </Link>

            {/* Title link */}
            <div className="min-w-0">
              <Link
                href={`/title/${title.slug}`}
                className="text-text hover:text-accent-fg focus-visible:ring-ring line-clamp-1 rounded-sm text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 sm:text-sm"
              >
                {title.title}
              </Link>
            </div>

            {/* 4-verdict rating selector */}
            <div className="mt-auto pt-1">
              <VerdictSelector
                value={currentVerdict}
                onChange={(verdict) => handleRate(title.id, verdict)}
                size="sm"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
