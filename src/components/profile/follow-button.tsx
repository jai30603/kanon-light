"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import {
  followUserAction,
  unfollowUserAction,
} from "@/features/follows/actions";
import { UserCheck, UserPlus, Clock, Loader2 } from "lucide-react";
import { usePrefersReducedMotion } from "@/components/motion";
import { cn } from "@/lib/utils";
import { logger } from "@/lib/logger";
import { useRequireAuth } from "@/hooks/use-require-auth";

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
  const prefersReduced = usePrefersReducedMotion();
  const { requireAuth } = useRequireAuth();
  const [isFollowing, setIsFollowing] = React.useState(initialIsFollowing);
  const [isPending, setIsPending] = React.useState(initialIsPending);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isHovered, setIsHovered] = React.useState(false);

  // Don't render follow button for own profile
  if (currentUserId && currentUserId === targetUserId) {
    return null;
  }

  const handleFollowClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    requireAuth(async () => {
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
        logger.error("Follow error", err);
      } finally {
        setIsLoading(false);
      }
    }, `/u/${targetUsername}`);
  };

  const stateKey = isLoading
    ? "loading"
    : isFollowing
      ? isHovered
        ? "unfollow"
        : "following"
      : isPending
        ? isHovered
          ? "cancel"
          : "requested"
        : isTargetPrivate
          ? "request"
          : "follow";

  const renderContent = () => {
    switch (stateKey) {
      case "loading":
        return (
          <span className="flex items-center">
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            <span>Saving...</span>
          </span>
        );
      case "unfollow":
        return (
          <span className="flex items-center">
            <UserCheck className="mr-1.5 h-3.5 w-3.5" />
            <span>Unfollow</span>
          </span>
        );
      case "following":
        return (
          <span className="flex items-center">
            <UserCheck className="mr-1.5 h-3.5 w-3.5" />
            <span>Following</span>
          </span>
        );
      case "cancel":
        return (
          <span className="flex items-center">
            <Clock className="mr-1.5 h-3.5 w-3.5" />
            <span>Cancel Request</span>
          </span>
        );
      case "requested":
        return (
          <span className="flex items-center">
            <Clock className="mr-1.5 h-3.5 w-3.5" />
            <span>Requested</span>
          </span>
        );
      case "request":
        return (
          <span className="flex items-center">
            <UserPlus className="mr-1.5 h-3.5 w-3.5" />
            <span>Request</span>
          </span>
        );
      case "follow":
      default:
        return (
          <span className="flex items-center">
            <UserPlus className="mr-1.5 h-3.5 w-3.5" />
            <span>Follow</span>
          </span>
        );
    }
  };

  const getVariant = () => {
    if (isLoading) return "secondary";
    if (isFollowing) return isHovered ? "danger" : "secondary";
    if (isPending) return isHovered ? "danger" : "outline";
    return "primary";
  };

  return (
    <Button
      variant={getVariant()}
      size={size}
      onClick={handleFollowClick}
      disabled={isLoading}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        "min-w-[105px] overflow-hidden transition-all duration-200 select-none",
        isPending && !isHovered && "border-amber/40 text-amber",
        isFollowing && !isHovered && "bg-surface-2 border-border text-text",
        className
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={stateKey}
          initial={prefersReduced ? false : { opacity: 0, y: 6, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReduced ? undefined : { opacity: 0, y: -6, scale: 0.94 }}
          transition={{ type: "spring", stiffness: 500, damping: 26 }}
          className="inline-flex items-center justify-center"
        >
          {renderContent()}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}
