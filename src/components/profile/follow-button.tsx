"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  followUserAction,
  unfollowUserAction,
} from "@/features/follows/actions";
import { UserCheck, UserPlus, Clock, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FollowButtonProps {
  targetUserId: string;
  targetUsername: string;
  isTargetPrivate: boolean;
  initialIsFollowing: boolean;
  initialIsPending: boolean;
  currentUserId?: string | null;
  className?: string;
  size?: "sm" | "default";
}

export function FollowButton({
  targetUserId,
  targetUsername,
  isTargetPrivate,
  initialIsFollowing,
  initialIsPending,
  currentUserId,
  className,
  size = "default",
}: FollowButtonProps) {
  const router = useRouter();
  const [isFollowing, setIsFollowing] = React.useState(initialIsFollowing);
  const [isPending, setIsPending] = React.useState(initialIsPending);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isHovered, setIsHovered] = React.useState(false);

  // Don't render follow button for own profile
  if (currentUserId && currentUserId === targetUserId) {
    return null;
  }

  const handleFollowClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!currentUserId) {
      router.push(`/login?redirect=/u/${targetUsername}`);
      return;
    }

    setIsLoading(true);

    try {
      if (isFollowing || isPending) {
        // Unfollow or Cancel Request
        const res = await unfollowUserAction({ targetUserId });
        if (res.success) {
          setIsFollowing(false);
          setIsPending(false);
        }
      } else {
        // Follow
        const res = await followUserAction({ targetUserId });
        if (res.success && res.data) {
          if (res.data.status === "accepted") {
            setIsFollowing(true);
            setIsPending(false);
          } else {
            setIsFollowing(false);
            setIsPending(true);
          }
        }
      }
    } catch (err) {
      console.error("Follow error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <Button
        variant="secondary"
        size={size}
        disabled
        className={cn("min-w-[100px]", className)}
      >
        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
        <span>Saving...</span>
      </Button>
    );
  }

  if (isFollowing) {
    return (
      <Button
        variant={isHovered ? "danger" : "secondary"}
        size={size}
        onClick={handleFollowClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={cn(
          "min-w-[105px] transition-colors",
          !isHovered && "bg-surface-2 hover:border-danger/40 border-border",
          className
        )}
      >
        <UserCheck className="mr-1.5 h-3.5 w-3.5" />
        <span>{isHovered ? "Unfollow" : "Following"}</span>
      </Button>
    );
  }

  if (isPending) {
    return (
      <Button
        variant={isHovered ? "danger" : "outline"}
        size={size}
        onClick={handleFollowClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={cn(
          "border-amber/40 text-amber hover:bg-danger/10 hover:border-danger/40 min-w-[115px] transition-colors",
          className
        )}
      >
        <Clock className="mr-1.5 h-3.5 w-3.5" />
        <span>{isHovered ? "Cancel Request" : "Requested"}</span>
      </Button>
    );
  }

  return (
    <Button
      variant="primary"
      size={size}
      onClick={handleFollowClick}
      className={cn("min-w-[95px] shadow-sm", className)}
    >
      <UserPlus className="mr-1.5 h-3.5 w-3.5" />
      <span>{isTargetPrivate ? "Request" : "Follow"}</span>
    </Button>
  );
}
