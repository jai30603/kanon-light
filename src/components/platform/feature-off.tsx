import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Calm state shown when a platform switch is off. Reveals nothing else. */
export function FeatureOff({ name }: { name: string }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-24 text-center">
      <span className="bg-accent-soft text-accent-fg flex h-14 w-14 items-center justify-center rounded-full">
        <Sparkles aria-hidden="true" className="h-6 w-6" />
      </span>
      <h1 className="font-heading text-text text-2xl font-bold">
        {name} isn&apos;t available yet
      </h1>
      <p className="text-text-secondary text-sm">
        We&apos;re still getting it ready. Check back soon.
      </p>
      <Button asChild variant="secondary" className="rounded-full">
        <Link href="/">Back to home</Link>
      </Button>
    </div>
  );
}
