import * as React from "react";
import { cn } from "@/lib/utils";
import { LucideIcon, Inbox } from "lucide-react";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "border-border bg-surface/50 flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed p-8 text-center",
        className
      )}
      {...props}
    >
      <div className="bg-surface-2 border-border text-muted mb-3 flex h-11 w-11 items-center justify-center rounded-[var(--radius-button)] border">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-text text-sm font-semibold">{title}</h3>
      {description && (
        <p className="text-text-secondary mt-1 max-w-sm text-xs">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
