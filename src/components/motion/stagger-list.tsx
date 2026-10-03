"use client";

import * as React from "react";
import { motion, type HTMLMotionProps, type Variants } from "motion/react";
import { usePrefersReducedMotion } from "./use-reduced-motion";
import { cn } from "@/lib/utils";

export interface StaggerListProps extends Omit<
  HTMLMotionProps<"div">,
  "children"
> {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
  initialDelay?: number;
}

export interface StaggerItemProps extends Omit<
  HTMLMotionProps<"div">,
  "children"
> {
  children: React.ReactNode;
  className?: string;
}

const itemSpringVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 16,
    scale: 0.98,
  },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 400,
      damping: 26,
      mass: 0.8,
    },
  },
};

const reducedMotionItemVariants: Variants = {
  hidden: { opacity: 1, y: 0, scale: 1 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0 } },
};

/**
 * StaggerItem: An individual animated item inside or outside a StaggerList.
 */
export function StaggerItem({
  children,
  className,
  ...props
}: StaggerItemProps) {
  const prefersReduced = usePrefersReducedMotion();

  return (
    <motion.div
      variants={prefersReduced ? reducedMotionItemVariants : itemSpringVariants}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

StaggerItem.displayName = "StaggerItem";

/**
 * StaggerList: Wraps child elements with bouncy spring-based entrance and staggered delays.
 * Automatically wraps direct children in StaggerItem if not already wrapped.
 */
export function StaggerList({
  children,
  className,
  staggerDelay = 0.04, // 40ms fast stagger
  initialDelay = 0,
  ...props
}: StaggerListProps) {
  const prefersReduced = usePrefersReducedMotion();

  const containerVariants: Variants = React.useMemo(() => {
    if (prefersReduced) {
      return {
        hidden: { opacity: 1 },
        show: { opacity: 1, transition: { duration: 0 } },
      };
    }
    return {
      hidden: { opacity: 0 },
      show: {
        opacity: 1,
        transition: {
          delayChildren: initialDelay,
          staggerChildren: staggerDelay,
        },
      },
    };
  }, [prefersReduced, initialDelay, staggerDelay]);

  // Check if children are already wrapped in StaggerItem or if we should auto-wrap
  const childArray = React.Children.toArray(children);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className={cn(className)}
      {...props}
    >
      {childArray.map((child, index) => {
        if (!React.isValidElement(child)) return child;

        // If the child is already a StaggerItem, keep as-is with its key
        const childType = child.type as { displayName?: string } | undefined;
        if (childType?.displayName === "StaggerItem") {
          return child;
        }

        return <StaggerItem key={child.key ?? index}>{child}</StaggerItem>;
      })}
    </motion.div>
  );
}
