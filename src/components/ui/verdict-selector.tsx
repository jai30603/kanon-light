"use client";

import * as React from "react";
import { motion } from "motion/react";
import {
  getVerdict,
  listVerdictsInOrder,
  type VerdictLevel,
} from "@/lib/verdict-config";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/components/motion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface VerdictSelectorProps {
  value?: VerdictLevel | null;
  onChange: (level: VerdictLevel) => void;
  size?: "sm" | "default" | "lg";
  disabled?: boolean;
  className?: string;
}

export function handleVerdictSelectorKeyDown(
  event: Pick<React.KeyboardEvent<HTMLButtonElement>, "key" | "preventDefault">,
  index: number,
  tiers: ReadonlyArray<{ level: VerdictLevel }>,
  buttonRefs: ReadonlyArray<{ focus: () => void } | null>,
  onChange: (level: VerdictLevel) => void,
  disabled = false
): number | null {
  if (disabled || tiers.length === 0) return null;
  let nextIndex: number | null = null;

  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    event.preventDefault();
    nextIndex = (index + 1) % tiers.length;
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    event.preventDefault();
    nextIndex = (index - 1 + tiers.length) % tiers.length;
  } else if (event.key === "Home") {
    event.preventDefault();
    nextIndex = 0;
  } else if (event.key === "End") {
    event.preventDefault();
    nextIndex = tiers.length - 1;
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    onChange(tiers[index].level);
    return index;
  }

  if (nextIndex !== null) {
    buttonRefs[nextIndex]?.focus();
  }
  return nextIndex;
}

export function VerdictSelector({
  value,
  onChange,
  size = "default",
  disabled = false,
  className,
}: VerdictSelectorProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const tiers = React.useMemo(() => listVerdictsInOrder("best"), []);
  const buttonRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const selectedTier = value ? getVerdict(value) : null;

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    handleVerdictSelectorKeyDown(
      event,
      index,
      tiers,
      buttonRefs.current,
      onChange,
      disabled
    );
  };

  const iconSizeClass =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-5 w-5" : "h-[18px] w-[18px]";

  return (
    <TooltipProvider delayDuration={180}>
      <div className={cn("flex flex-col gap-1.5", className)}>
        <div
          role="group"
          aria-label="Select your verdict"
          className="border-border bg-surface-2 inline-flex w-fit max-w-full flex-nowrap items-center gap-1 rounded-full border p-1"
        >
          {tiers.map((option, index) => {
            const isSelected = value === option.level;
            const Icon = option.icon;

            return (
              <Tooltip key={option.level}>
                <TooltipTrigger asChild>
                  <motion.button
                    ref={(el) => {
                      buttonRefs.current[index] = el;
                    }}
                    type="button"
                    disabled={disabled}
                    aria-pressed={isSelected}
                    aria-label={option.label}
                    title={option.label}
                    onClick={() => onChange(option.level)}
                    onKeyDown={(e) => handleKeyDown(e, index)}
                    whileTap={
                      prefersReducedMotion || disabled
                        ? undefined
                        : { scale: 0.94 }
                    }
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 460, damping: 28 }
                    }
                    className={cn(
                      "focus-visible:ring-ring inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors select-none focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50",
                      isSelected
                        ? cn(
                            option.badgeClass,
                            "gap-1.5 sm:px-3.5",
                            size === "lg" ? "px-2.5 sm:px-4" : "px-2.5"
                          )
                        : "text-text-secondary hover:bg-elevated hover:text-text border-transparent bg-transparent"
                    )}
                  >
                    <Icon
                      aria-hidden="true"
                      className={cn(
                        iconSizeClass,
                        "shrink-0",
                        isSelected ? option.textClass : "text-text-secondary"
                      )}
                    />
                    {isSelected && (
                      <span className="hidden text-xs font-semibold whitespace-nowrap sm:inline">
                        {option.label}
                      </span>
                    )}
                  </motion.button>
                </TooltipTrigger>
                <TooltipContent side="top" className="font-medium">
                  {option.label}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        {/* Mobile selected-tier word readout so the bar itself stays <= 300px on 375px screens */}
        {selectedTier && (
          <div className="flex items-center gap-1.5 pl-1 sm:hidden">
            <selectedTier.icon
              aria-hidden="true"
              className={cn("h-3.5 w-3.5 shrink-0", selectedTier.textClass)}
            />
            <span
              className={cn("text-xs font-semibold", selectedTier.textClass)}
            >
              {selectedTier.label}
            </span>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
