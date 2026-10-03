"use client";

import * as React from "react";
import { motion, AnimatePresence, type Transition } from "motion/react";
import { usePrefersReducedMotion } from "./use-reduced-motion";
import { cn } from "@/lib/utils";

export interface TabTransitionProps {
  tabKey: string;
  children: React.ReactNode;
  className?: string;
}

const springTransition: Transition = {
  type: "spring",
  stiffness: 400,
  damping: 28,
  mass: 0.8,
};

/**
 * TabTransition: Animates switching between tab views with a snappy spring crossfade and slide.
 * Instantly transitions when prefers-reduced-motion is enabled.
 */
export function TabTransition({
  tabKey,
  children,
  className,
}: TabTransitionProps) {
  const prefersReduced = usePrefersReducedMotion();

  if (prefersReduced) {
    return <div className={cn("w-full", className)}>{children}</div>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={tabKey}
        initial={{ opacity: 0, y: 12, scale: 0.995 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.995 }}
        transition={springTransition}
        className={cn("w-full", className)}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
