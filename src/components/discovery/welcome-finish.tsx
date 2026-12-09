"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { completeOnboardingAction } from "@/features/discovery/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";

/** "I'm done" for the welcome quiz. Signed-in only (the page is protected). */
export function WelcomeFinish({
  next,
  ready,
}: {
  next: string;
  ready: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [pending, setPending] = React.useState(false);

  function finish() {
    requireAuth(() => void save());
  }

  async function save() {
    setPending(true);
    try {
      const res = await completeOnboardingAction();
      if (!res.success) {
        toast({ title: res.error || "Couldn't save", type: "danger" });
        return;
      }
      router.push(next);
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      onClick={finish}
      disabled={pending}
      size="lg"
      className="glow-primary rounded-full"
    >
      {pending ? "Saving..." : ready ? "See my picks" : "Skip for now"}
    </Button>
  );
}
