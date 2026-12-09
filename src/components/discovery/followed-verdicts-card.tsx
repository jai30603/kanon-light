import * as React from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import { VerdictBadge } from "@/components/ui/badge";
import type { MemberVerdict } from "@/features/discovery/queries";

/** Title page sidebar: verdicts from people the viewer follows. */
export function FollowedVerdictsCard({
  verdicts,
}: {
  verdicts: MemberVerdict[];
}) {
  if (verdicts.length === 0) return null;
  return (
    <section
      aria-labelledby="followed-verdicts-heading"
      className="glass space-y-3 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]"
    >
      <div className="flex items-center gap-2">
        <Users aria-hidden="true" className="text-accent-fg h-4 w-4 shrink-0" />
        <h3
          id="followed-verdicts-heading"
          className="font-heading text-text text-sm font-bold"
        >
          People you follow
        </h3>
        <span className="text-muted ml-auto text-xs tabular-nums">
          {verdicts.length}
        </span>
      </div>
      <ul className="space-y-1">
        {verdicts.map((v) => (
          <li key={v.userId}>
            <Link
              href={`/u/${v.username}`}
              className="hover:bg-surface-2 focus-visible:ring-ring flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 transition-colors focus:outline-none focus-visible:ring-2"
            >
              <UserAvatar
                name={v.displayName || v.username}
                username={v.username}
                avatarColor={v.avatarColor}
                size="sm"
              />
              <span className="text-text min-w-0 flex-1 truncate text-sm font-medium">
                {v.displayName || v.username}
              </span>
              <VerdictBadge verdict={v.verdict} size="sm" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
