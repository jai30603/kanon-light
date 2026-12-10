"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { resolveAppealAction } from "@/features/safety/actions";
import type { AppealRow } from "@/features/safety/queries";
import { formatRelativeTime } from "@/lib/utils";

/** Pending appeals with keep / lift decisions. */
export function AppealsClient({ initial }: { initial: AppealRow[] }) {
  const { toast } = useToast();
  const [rows, setRows] = React.useState(initial);
  const [busy, setBusy] = React.useState<string | null>(null);

  const decide = async (a: AppealRow, decision: "upheld" | "lifted") => {
    setBusy(a.id);
    const res = await resolveAppealAction({ appealId: a.id, decision });
    setBusy(null);
    if (!res.success) {
      toast({ title: res.error || "Couldn't save", type: "danger" });
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== a.id));
    toast({
      title:
        decision === "lifted"
          ? `Lifted @${a.username}'s suspension`
          : `Kept @${a.username} suspended`,
      type: "success",
    });
  };

  if (rows.length === 0) {
    return <p className="text-muted text-sm">No appeals waiting.</p>;
  }

  return (
    <ul className="space-y-3">
      {rows.map((a) => (
        <li
          key={a.id}
          className="border-border bg-surface-2 space-y-3 rounded-xl border p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href={`/u/${a.username}`}
              className="text-text hover:text-accent-fg flex items-center gap-2 text-sm font-semibold"
            >
              <UserAvatar
                username={a.username}
                avatarColor={a.avatarColor}
                size="sm"
              />
              @{a.username}
            </Link>
            <span className="text-muted text-xs">
              Appealed {formatRelativeTime(a.createdAt)} · suspended{" "}
              {formatRelativeTime(a.suspendedAt)}
            </span>
          </div>
          <div className="text-xs">
            <span className="text-muted font-semibold tracking-wider uppercase">
              Reason
            </span>
            <p className="text-text-secondary mt-0.5">{a.reason}</p>
          </div>
          <div className="text-xs">
            <span className="text-muted font-semibold tracking-wider uppercase">
              Their appeal
            </span>
            <p className="text-text mt-0.5 text-sm whitespace-pre-wrap">
              {a.body}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              className="rounded-full"
              disabled={busy !== null}
              onClick={() => decide(a, "upheld")}
            >
              {busy === a.id ? (
                <Loader2 className="h-4 w-4 motion-safe:animate-spin" />
              ) : (
                <X aria-hidden="true" className="mr-1 h-4 w-4" />
              )}
              Keep suspended
            </Button>
            <Button
              size="sm"
              className="rounded-full"
              disabled={busy !== null}
              onClick={() => decide(a, "lifted")}
            >
              <Check aria-hidden="true" className="mr-1 h-4 w-4" />
              Lift suspension
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
