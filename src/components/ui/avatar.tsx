"use client";

import * as React from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn } from "@/lib/utils";

// Deterministic color palette matching design tokens (avoiding the 4 fixed verdict colors)
const USER_COLOR_PAIRS = [
  { bg: "bg-accent-soft border-primary/30", text: "text-accent-fg" },
  {
    bg: "bg-post-verdict/15 border-post-verdict/30",
    text: "text-post-verdict",
  },
  { bg: "bg-success/15 border-success/30", text: "text-success" },
  { bg: "bg-post-badge/15 border-post-badge/30", text: "text-post-badge" },
  { bg: "bg-surface-2 border-border", text: "text-text" },
];

/**
 * Maps avatar color tokens to theme-safe text classes.
 * Ensures WCAG AA readable contrast in both Dark and Light modes:
 * - Mint ("text-primary") must NEVER render as raw mint text on light surfaces.
 * - Maps to "text-accent-fg" (Mint #2ef2a8 in dark, Deep Mint #06684a in light, > 6.8:1 contrast).
 * - Maps all other colors to dual-theme classes guaranteeing >= 4.5:1 contrast against surface-2 in both modes.
 */
export const AVATAR_COLOR_MAP: Record<string, string> = {
  "text-primary": "text-accent-fg",
  "text-cyan": "dark:text-cyan-400 text-cyan-700",
  "text-amber": "dark:text-amber-400 text-amber-800",
  "text-rose": "dark:text-rose-400 text-rose-700",
  "text-emerald": "dark:text-emerald-400 text-emerald-800",
  "text-blue": "dark:text-blue-400 text-blue-700",
  "text-indigo": "dark:text-indigo-400 text-indigo-800",
  "text-fuchsia": "dark:text-fuchsia-400 text-fuchsia-800",
};

export function getThemeSafeAvatarColor(color?: string | null): string {
  if (!color) return "text-text";
  if (color in AVATAR_COLOR_MAP) {
    return AVATAR_COLOR_MAP[color];
  }
  // Allow intentional neutral text classes to pass through
  if (
    color === "text-muted" ||
    color === "text-text" ||
    color === "text-text-secondary"
  ) {
    return color;
  }
  // Safe default for any unknown or legacy token (e.g. text-brand-orange)
  return AVATAR_COLOR_MAP["text-primary"];
}

export function getUserColor(identifier: string) {
  let hash = 0;
  for (let i = 0; i < identifier.length; i++) {
    hash = identifier.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % USER_COLOR_PAIRS.length;
  return USER_COLOR_PAIRS[index];
}

const Avatar = React.forwardRef<
  React.ComponentRef<typeof AvatarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn(
      "border-border bg-surface-2 relative flex h-9 w-9 shrink-0 overflow-hidden rounded-full border",
      className
    )}
    {...props}
  />
));
Avatar.displayName = AvatarPrimitive.Root.displayName;

interface UserAvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  name?: string;
  username?: string;
  avatarColor?: string;
  initials?: string;
  size?: "xs" | "sm" | "default" | "lg" | "xl";
}

export function UserAvatar({
  name,
  username,
  avatarColor,
  initials,
  size = "default",
  className,
  ...props
}: UserAvatarProps) {
  const displayName = name || username || "User";
  const displayInitials =
    initials ||
    displayName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() ||
    "??";

  const safeColor = avatarColor
    ? getThemeSafeAvatarColor(avatarColor)
    : undefined;
  const colorPair = safeColor
    ? { bg: "bg-surface-2 border-border", text: safeColor }
    : getUserColor(displayName);

  const sizeClasses = {
    xs: "h-6 w-6 text-[10px]",
    sm: "h-7 w-7 text-xs",
    default: "h-9 w-9 text-xs",
    lg: "h-11 w-11 text-sm font-semibold",
    xl: "h-16 w-16 text-lg font-bold",
  };

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full border font-mono font-medium select-none",
        colorPair.bg,
        colorPair.text,
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {displayInitials}
    </div>
  );
}

export { Avatar };
