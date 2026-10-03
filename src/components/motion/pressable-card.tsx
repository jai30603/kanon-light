"use client";

import * as React from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { usePrefersReducedMotion } from "./use-reduced-motion";
import { cn } from "@/lib/utils";

export interface PressableCardProps extends Omit<
  HTMLMotionProps<"div">,
  "children"
> {
  children: React.ReactNode;
  className?: string;
  hoverScale?: number;
  tapScale?: number;
  elevation?: "none" | "sm" | "md" | "lg";
  disableElevationHover?: boolean;
}

/**
 * PressableCard: Wraps cards with spring-based hover scale, active press/tap bounce,
 * and elevation transitions. Degrades to static layout if reduced motion is requested.
 */
export const PressableCard = React.forwardRef<
  HTMLDivElement,
  PressableCardProps
>(
  (
    {
      children,
      className,
      hoverScale = 1.015,
      tapScale = 0.975,
      elevation = "sm",
      disableElevationHover = false,
      ...props
    },
    ref
  ) => {
    const prefersReduced = usePrefersReducedMotion();

    const hoverProps = prefersReduced
      ? {}
      : {
          scale: hoverScale,
          y: -2,
        };

    const tapProps = prefersReduced
      ? {}
      : {
          scale: tapScale,
          y: 0,
        };

    const shadowClasses = {
      none: "shadow-none hover:shadow-xs",
      sm: "shadow-xs hover:shadow-md",
      md: "shadow-md hover:shadow-lg",
      lg: "shadow-lg hover:shadow-2xl",
    }[elevation];

    return (
      <motion.div
        ref={ref}
        whileHover={hoverProps}
        whileTap={tapProps}
        transition={{
          type: "spring",
          stiffness: 420,
          damping: 24,
          mass: 0.7,
        }}
        className={cn(
          "transition-shadow duration-200",
          !disableElevationHover && shadowClasses,
          className
        )}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
);

PressableCard.displayName = "PressableCard";
