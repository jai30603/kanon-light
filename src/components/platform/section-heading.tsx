import * as React from "react";
import { cn } from "@/lib/utils";

export interface SectionHeadingProps {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

/** Eyebrow + heading + optional action link, matching the home page shelves. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  action,
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-3",
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2
          id={id}
          className="font-heading text-text text-xl font-black tracking-tight sm:text-2xl"
        >
          {title}
        </h2>
        {description && (
          <p className="text-text-secondary mt-0.5 text-sm">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
