import * as React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getTasteMatches } from "@/features/taste/queries";
import { Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Taste Circle — Kanon Light",
  description: "People whose verdicts agree with yours.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function TastePage() {
  const session = await getCurrentUser();

  if (!session?.user) {
    redirect("/login?next=/taste");
  }

  // Fetch initial taste matches for viewer
  await getTasteMatches(session.user.id);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header section */}
      <header className="border-border/40 space-y-2 border-b pb-5">
        <div className="flex items-center gap-2.5">
          <Sparkles
            className="text-primary h-6 w-6 shrink-0"
            aria-hidden="true"
          />
          <h1 className="font-display text-text text-2xl font-bold tracking-tight sm:text-3xl">
            Taste Circle
          </h1>
        </div>
        <p className="text-text-secondary text-base">
          People whose verdicts agree with yours
        </p>
        <p className="text-muted text-xs sm:text-sm">
          Match % shows how closely your verdicts agree on titles you both
          rated. It is not a measure of whether you like the same kinds of
          stories.
        </p>
      </header>

      {/* Main content slot */}
      <div id="taste-content" className="space-y-6" />
    </div>
  );
}
