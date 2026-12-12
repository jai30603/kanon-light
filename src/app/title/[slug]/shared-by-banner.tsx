import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import { invitePath } from "@/features/invites/rules";

/** The username in `?from=`, or null when it can't be one. */
export function parseSharedBy(
  raw: string | string[] | undefined
): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().toLowerCase();
  return /^[a-z0-9_]{3,20}$/.test(name) ? name : null;
}

/** Shown to people who arrive on a link a member shared. */
export function SharedByBanner({
  username,
  displayName,
  avatarColor,
}: {
  username: string;
  displayName: string | null;
  avatarColor: string;
}) {
  return (
    <Link
      href={invitePath(username)}
      className="glass border-border hover:border-border-hover focus-visible:ring-ring inline-flex min-h-11 max-w-full items-center gap-3 rounded-full border py-1.5 pr-4 pl-1.5 text-sm transition-colors outline-none focus-visible:ring-2"
    >
      <UserAvatar
        name={displayName || username}
        avatarColor={avatarColor}
        size="sm"
      />
      <span className="text-text-secondary min-w-0 truncate">
        <span className="text-text font-semibold">{`@${username}`}</span> shared
        this with you
      </span>
      <span className="text-accent-fg inline-flex shrink-0 items-center gap-1 font-semibold">
        Compare taste
        <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </span>
    </Link>
  );
}
