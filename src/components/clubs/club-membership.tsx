"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { EyeOff, Eye } from "lucide-react";
import {
  joinClubAction,
  leaveClubAction,
  toggleClubHiddenAction,
} from "@/features/clubs/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";

export function ClubJoinButton({
  clubId,
  role,
}: {
  clubId: string;
  role: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [pending, setPending] = React.useState(false);

  if (role === "owner") {
    return (
      <span className="bg-accent-soft text-accent-fg inline-flex min-h-9 items-center rounded-full px-4 text-sm font-semibold">
        You own this club
      </span>
    );
  }

  const joined = Boolean(role);
  return (
    <Button
      variant={joined ? "secondary" : "default"}
      className="rounded-full"
      disabled={pending}
      onClick={() =>
        requireAuth(async () => {
          if (joined && !window.confirm("Leave this club?")) return;
          setPending(true);
          const res = joined
            ? await leaveClubAction({ clubId })
            : await joinClubAction({ clubId });
          setPending(false);
          if (!res.success) {
            toast({
              title: res.error || "Something went wrong",
              type: "danger",
            });
            return;
          }
          router.refresh();
        })
      }
    >
      {pending ? "..." : joined ? "Leave club" : "Join club"}
    </Button>
  );
}

/** Admin only: hide or show a club. */
export function ClubAdminHideButton({
  clubId,
  hidden,
}: {
  clubId: string;
  hidden: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = React.useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      className="rounded-full"
      disabled={pending}
      onClick={async () => {
        if (!hidden && !window.confirm("Hide this club from everyone?")) return;
        setPending(true);
        const res = await toggleClubHiddenAction({ clubId });
        setPending(false);
        if (!res.success) {
          toast({ title: res.error || "Couldn't update", type: "danger" });
          return;
        }
        toast({
          title: res.data?.hidden ? "Club hidden" : "Club visible again",
          type: "success",
        });
        router.refresh();
      }}
    >
      {hidden ? (
        <Eye aria-hidden="true" className="h-4 w-4" />
      ) : (
        <EyeOff aria-hidden="true" className="h-4 w-4" />
      )}
      {hidden ? "Show club (admin)" : "Hide club (admin)"}
    </Button>
  );
}
