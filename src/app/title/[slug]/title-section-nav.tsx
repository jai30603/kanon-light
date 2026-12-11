"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface TitleSection {
  id: string;
  label: string;
  count?: number;
}

/**
 * Sticky in-page tabs under the header. Each tab jumps to its section; the
 * section nearest the top of the screen is marked as current.
 */
export function TitleSectionNav({ sections }: { sections: TitleSection[] }) {
  const [active, setActive] = React.useState(sections[0]?.id ?? "");

  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting)
            visible.set(e.target.id, e.boundingClientRect.top);
          else visible.delete(e.target.id);
        }
        const first = sections.find((s) => visible.has(s.id));
        if (first) setActive(first.id);
      },
      { rootMargin: "-140px 0px -55% 0px" }
    );
    for (const s of sections) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [sections]);

  if (sections.length < 2) return null;
  return (
    <nav
      aria-label="Sections"
      className="border-border bg-background/90 sticky top-16 z-30 border-b backdrop-blur"
    >
      <ul className="mx-auto flex max-w-7xl gap-6 px-6 text-sm">
        {sections.map((s) => {
          const current = s.id === active;
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={current ? "location" : undefined}
                onClick={() => setActive(s.id)}
                className={cn(
                  "focus-visible:ring-ring -mb-px inline-flex items-center gap-1.5 border-b-2 py-3 transition-colors focus:outline-none focus-visible:ring-2",
                  current
                    ? "border-primary text-text font-semibold"
                    : "text-text-secondary hover:text-text border-transparent"
                )}
              >
                {s.label}
                {typeof s.count === "number" && s.count > 0 && (
                  <span className="text-muted tabular-nums">{s.count}</span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
