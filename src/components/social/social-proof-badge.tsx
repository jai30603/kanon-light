import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import type { SocialProofDisplay } from "@/features/social-proof/rules";
import { cn } from "@/lib/utils";

export interface SocialProofBadgeProps {
  proof?: SocialProofDisplay | null;
  className?: string;
  size?: "sm" | "md";
  verb?: "Liked" | "Favorited";
}

export function SocialProofBadge({
  proof,
  className,
  size = "sm",
  verb = "Liked",
}: SocialProofBadgeProps) {
  if (!proof || proof.totalCount === 0 || proof.likers.length === 0) {
    return null;
  }

  const { likers, totalCount, displayText } = proof;

  return (
    <div
      className={cn(
        "text-text-secondary flex flex-wrap items-center gap-2 text-xs",
        className
      )}
      aria-label={displayText}
    >
      {/* Avatar stack (up to 3 overlapping avatars) */}
      <div className="flex items-center -space-x-1.5 overflow-hidden py-0.5">
        {likers.map((liker) => (
          <Link
            key={liker.userId}
            href={`/u/${liker.username}`}
            className="focus-visible:ring-ring ring-surface relative rounded-full ring-2 transition-transform hover:z-10 hover:scale-105 focus:outline-none focus-visible:ring-2"
            title={`@${liker.username}`}
            aria-label={`View @${liker.username}'s profile`}
          >
            <UserAvatar
              username={liker.username}
              name={liker.displayName || undefined}
              avatarColor={liker.avatarColor || undefined}
              size={size === "md" ? "sm" : "xs"}
              className="border-border/40 h-5 w-5 border text-[9px]"
            />
          </Link>
        ))}
      </div>

      {/* Linked display text */}
      <span className="text-muted leading-tight">
        {verb} by{" "}
        {likers.length === 1 ? (
          <Link
            href={`/u/${likers[0].username}`}
            className="focus-visible:ring-ring text-text-secondary hover:text-text font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-1"
          >
            @{likers[0].username}
          </Link>
        ) : likers.length === 2 && totalCount === 2 ? (
          <>
            <Link
              href={`/u/${likers[0].username}`}
              className="focus-visible:ring-ring text-text-secondary hover:text-text font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-1"
            >
              @{likers[0].username}
            </Link>{" "}
            and{" "}
            <Link
              href={`/u/${likers[1].username}`}
              className="focus-visible:ring-ring text-text-secondary hover:text-text font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-1"
            >
              @{likers[1].username}
            </Link>
          </>
        ) : totalCount === 3 && likers.length >= 3 ? (
          <>
            <Link
              href={`/u/${likers[0].username}`}
              className="focus-visible:ring-ring text-text-secondary hover:text-text font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-1"
            >
              @{likers[0].username}
            </Link>
            ,{" "}
            <Link
              href={`/u/${likers[1].username}`}
              className="focus-visible:ring-ring text-text-secondary hover:text-text font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-1"
            >
              @{likers[1].username}
            </Link>{" "}
            and{" "}
            <Link
              href={`/u/${likers[2].username}`}
              className="focus-visible:ring-ring text-text-secondary hover:text-text font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-1"
            >
              @{likers[2].username}
            </Link>
          </>
        ) : (
          <>
            <Link
              href={`/u/${likers[0].username}`}
              className="focus-visible:ring-ring text-text-secondary hover:text-text font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-1"
            >
              @{likers[0].username}
            </Link>
            ,{" "}
            <Link
              href={`/u/${likers[1].username}`}
              className="focus-visible:ring-ring text-text-secondary hover:text-text font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-1"
            >
              @{likers[1].username}
            </Link>{" "}
            and {totalCount - 2} other{totalCount - 2 === 1 ? "" : "s"} you
            follow
          </>
        )}
      </span>
    </div>
  );
}
