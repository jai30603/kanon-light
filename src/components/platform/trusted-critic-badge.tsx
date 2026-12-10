import * as React from "react";
import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small "Trusted critic" label. Admin-granted, never automatic. */
export function TrustedCriticBadge({
  size = "sm",
  className,
}: {
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "border-violet/40 bg-violet/10 text-violet-fg inline-flex shrink-0 items-center gap-1 rounded-full border font-semibold",
        size === "sm" ? "px-1.5 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs",
        className
      )}
      title="Trusted critic: picked by the Kanon Light team for thoughtful reviews"
    >
      <BadgeCheck
        aria-hidden="true"
        className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"}
      />
      Trusted critic
    </span>
  );
}
