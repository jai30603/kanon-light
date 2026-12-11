"use client";

import * as React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "default";
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  className,
  size = "default",
}: SegmentedControlProps<T>) {
  const id = React.useId();

  return (
    <div
      role="radiogroup"
      className={cn(
        "bg-surface-2 border-border inline-flex max-w-full scrollbar-none items-center overflow-x-auto overflow-y-hidden rounded-full border p-1",
        size === "sm" ? "h-8 text-xs" : "h-9 text-xs",
        className
      )}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={option.disabled}
            onClick={() => !option.disabled && onChange(option.value)}
            className={cn(
              "relative z-10 flex items-center justify-center gap-1.5 rounded-full px-3 font-medium transition-colors select-none",
              size === "sm" ? "py-1" : "py-1.5",
              option.disabled
                ? "cursor-not-allowed opacity-40"
                : "cursor-pointer",
              isSelected ? "text-text" : "text-text-secondary hover:text-text"
            )}
          >
            {isSelected && (
              <motion.div
                layoutId={`segment-pill-${id}`}
                className="bg-surface border-border absolute inset-0 z-[-1] rounded-full border shadow-sm"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
              />
            )}
            {Icon && <Icon className="h-3.5 w-3.5" />}
            <span>{option.label}</span>
            {typeof option.count === "number" && (
              <span
                className={cn(
                  "ml-1 rounded-full px-1.5 font-mono text-[10px]",
                  isSelected
                    ? "bg-surface-2 text-text"
                    : "bg-surface text-muted"
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
