import * as React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

/** Note shown where the spoiler shield hid reviews. */
export function SpoilerShieldNotice({ count }: { count: number }) {
  return (
    <p className="border-border bg-surface-2 text-text-secondary flex items-start gap-2 rounded-xl border p-3 text-xs">
      <ShieldCheck
        aria-hidden="true"
        className="text-accent-fg mt-0.5 h-4 w-4 shrink-0"
      />
      <span>
        Your spoiler shield hid {count} spoiler{" "}
        {count === 1 ? "review" : "reviews"}. They show up once you mark this
        title completed, or you can{" "}
        <Link
          href="/settings?tab=privacy"
          className="text-accent-fg font-semibold hover:underline"
        >
          turn the shield off
        </Link>
        .
      </span>
    </p>
  );
}
