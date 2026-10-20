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

  const colorPair = avatarColor
    ? { bg: "bg-surface-2 border-border", text: avatarColor }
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
