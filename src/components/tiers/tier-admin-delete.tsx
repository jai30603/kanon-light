"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteTierListAction } from "@/features/tiers/actions";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";

/** Admin only: deletes someone's tier list (audited server side). */
export function TierAdminDelete({ id }: { id: string }) {
  const router = useRouter();
  const { toast } = useToast();
  return (
    <Button
      variant="ghost"
      className="text-danger rounded-full"
      onClick={async () => {
        if (!window.confirm("Delete this tier list as an admin?")) return;
        const res = await deleteTierListAction({ id });
        if (!res.success) {
          toast({ title: res.error || "Couldn't delete", type: "danger" });
          return;
        }
        router.push("/tiers");
        router.refresh();
      }}
    >
      <Trash2 aria-hidden="true" className="h-4 w-4" /> Delete (admin)
    </Button>
  );
}
