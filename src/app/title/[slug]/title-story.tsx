"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** The synopsis, clamped to four lines with a Read more toggle. */
export function TitleStory({ text }: { text: string }) {
  const [open, setOpen] = React.useState(false);
  const long = text.length > 320;
  return (
    <div>
      <p
        id="title-story-text"
        className={cn(
          "text-text-soft text-sm leading-7 whitespace-pre-line",
          long && !open && "line-clamp-4"
        )}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls="title-story-text"
          onClick={() => setOpen((v) => !v)}
          className="text-accent-fg focus-visible:ring-ring mt-1 rounded text-xs font-semibold hover:underline focus:outline-none focus-visible:ring-2"
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
}
