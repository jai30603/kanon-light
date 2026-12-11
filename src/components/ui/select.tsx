"use client";

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  /** Accessible name when there is no visible <label>. */
  "aria-label"?: string;
  id?: string;
  className?: string;
  size?: "sm" | "default";
}

/**
 * Themed dropdown that matches the app's menus (glass panel, tokens only),
 * instead of the browser's native list. Built on Radix Select, so it keeps
 * keyboard support and screen reader semantics.
 */
export function Select({
  value,
  onValueChange,
  options,
  id,
  className,
  size = "default",
  ...rest
}: SelectProps) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={rest["aria-label"]}
        className={cn(
          "border-border-strong bg-surface-2 text-text hover:border-border-hover focus-visible:ring-ring data-[state=open]:border-border-hover inline-flex items-center justify-between gap-2 rounded-full border font-medium transition-colors focus:outline-none focus-visible:ring-2",
          size === "sm"
            ? "min-h-8 px-3 text-base sm:text-xs"
            : "min-h-10 px-4 text-base sm:text-sm",
          className
        )}
      >
        <SelectPrimitive.Value>
          {options.find((o) => o.value === value)?.label}
        </SelectPrimitive.Value>
        <SelectPrimitive.Icon asChild>
          <ChevronDown
            aria-hidden="true"
            className="text-muted h-4 w-4 shrink-0"
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="border-glass-border glass-strong text-text data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 z-50 max-h-[var(--radix-select-content-available-height)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border p-1.5 shadow-[var(--shadow-overlay)]"
        >
          <SelectPrimitive.Viewport>
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                className="text-text focus:bg-surface-2 data-[state=checked]:text-accent-fg relative flex min-h-9 cursor-pointer items-center rounded-lg py-1.5 pr-8 pl-3 text-sm outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
              >
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2.5 inline-flex">
                  <Check aria-hidden="true" className="h-4 w-4" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
