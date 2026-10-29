"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Heart } from "lucide-react";
import { usePrefersReducedMotion } from "@/components/motion";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { cn, formatCompactCount } from "@/lib/utils";

export interface LikeButtonProps {
  hasLiked: boolean;
  likeCount: number;
  onToggle: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

// 8 particles arranged radially around the heart
const PARTICLES = Array.from({ length: 8 }).map((_, i) => {
  const angle = (i * 2 * Math.PI) / 8;
  const distance = 16;
  return {
    id: i,
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    colorClass: i % 2 === 0 ? "bg-rose" : "bg-primary",
  };
});

export function LikeButton({
  hasLiked,
  likeCount,
  onToggle,
  disabled = false,
  ariaLabel,
  className,
}: LikeButtonProps) {
  const { requireAuth } = useRequireAuth();
  const prefersReduced = usePrefersReducedMotion();
  const [showBurst, setShowBurst] = React.useState(false);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;

    requireAuth(() => {
      if (!hasLiked && !prefersReduced) {
        setShowBurst(true);
      }
      onToggle();
    });
  };

  const formattedCount = formatCompactCount(likeCount);
  const showCount = likeCount > 0;
  const fullCountText = `${likeCount.toLocaleString()} ${likeCount === 1 ? "like" : "likes"}`;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={cn(
        "relative flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors select-none",
        hasLiked
          ? "border-rose/30 bg-rose/15 text-rose border"
          : "hover:bg-surface-2 text-muted hover:text-text border border-transparent",
        disabled && "cursor-default opacity-70",
        className
      )}
      title={fullCountText}
      aria-label={
        ariaLabel ||
        `${hasLiked ? "Unlike post" : "Like post"}${showCount ? ` (${fullCountText})` : ""}`
      }
    >
      {/* Icon Container with Spring Pop & Burst Flourish */}
      <span className="relative flex items-center justify-center">
        <motion.span
          animate={
            prefersReduced
              ? {}
              : hasLiked
                ? {
                    scale: [1, 1.45, 0.88, 1.15, 1],
                    rotate: [0, -10, 10, -5, 0],
                  }
                : {
                    scale: [1, 0.85, 1],
                  }
          }
          transition={{
            type: "spring",
            stiffness: 450,
            damping: 18,
          }}
          className="inline-flex"
        >
          <Heart
            className={cn(
              "h-3.5 w-3.5 transition-colors",
              hasLiked && "text-rose fill-current"
            )}
          />
        </motion.span>

        {/* Radial Heart-Burst Flourish on Like */}
        <AnimatePresence>
          {showBurst && !prefersReduced && (
            <motion.span
              key="burst"
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
              onAnimationComplete={() => setShowBurst(false)}
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              {PARTICLES.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{
                    x: p.x,
                    y: p.y,
                    scale: [0, 1.2, 0.3],
                    opacity: [1, 0.8, 0],
                  }}
                  transition={{
                    duration: 0.38,
                    ease: "easeOut",
                  }}
                  className={cn("absolute h-1 w-1 rounded-full", p.colorClass)}
                />
              ))}
            </motion.span>
          )}
        </AnimatePresence>
      </span>

      {/* Numerical count with spring tick (hidden when 0) */}
      {showCount && (
        <motion.span
          key={likeCount}
          initial={prefersReduced ? false : { y: -3, opacity: 0.7 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 25 }}
          className="font-mono text-xs tabular-nums"
        >
          {formattedCount}
        </motion.span>
      )}
    </button>
  );
}
