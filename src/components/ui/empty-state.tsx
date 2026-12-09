import * as React from "react";
import { cn } from "@/lib/utils";
import { LucideIcon, Inbox } from "lucide-react";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  variant?: "default" | "compact";
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  variant = "default",
  className,
  ...props
}: EmptyStateProps) {
  const isCompact = variant === "compact";
  return (
    <div
      className={cn(
        "border-border/70 bg-surface flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed text-center",
        isCompact ? "p-6" : "p-8 sm:p-10",
        className
      )}
      {...props}
    >
      <div
        className={cn(
          "bg-surface-2 border-border text-accent-fg mb-3 flex items-center justify-center rounded-2xl border",
          isCompact ? "h-10 w-10" : "h-12 w-12"
        )}
      >
        <Icon className={isCompact ? "h-4 w-4" : "h-5 w-5"} />
      </div>
      <h3 className="font-heading text-text text-sm font-bold tracking-tight">
        {title}
      </h3>
      {description && (
        <p className="text-text-secondary mt-1.5 max-w-sm text-xs leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
