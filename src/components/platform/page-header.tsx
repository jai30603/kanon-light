import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

/** Hero header for platform v2 pages: glass panel, gradient icon, glow. */
export function PageHeader({
  icon: Icon,
  eyebrow,
  title,
  description,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "glass border-glass-border relative overflow-hidden rounded-[var(--radius-hero)] border p-5 sm:p-7",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="bg-gradient-brand pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full opacity-20 blur-3xl"
      />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span className="bg-gradient-brand text-primary-foreground glow-soft flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
            <Icon aria-hidden="true" className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <span className="eyebrow">{eyebrow}</span>
            <h1 className="font-heading text-text text-2xl font-black tracking-tight sm:text-3xl">
              {title}
            </h1>
            {description && (
              <p className="text-text-secondary mt-1 max-w-2xl text-sm">
                {description}
              </p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>
        )}
      </div>
    </header>
  );
}
