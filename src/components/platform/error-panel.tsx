"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ErrorPanelProps {
  error: Error & { digest?: string };
  retry: () => void;
  /** Where the secondary button goes, e.g. "/" or "/kanongram". */
  backHref?: string;
  backLabel?: string;
}

/**
 * Calm fallback for route error boundaries. Never shows the error message
 * (server errors are redacted in production anyway); shows the digest so a
 * member can quote it to support.
 */
export function ErrorPanel({
  error,
  retry,
  backHref = "/",
  backLabel = "Back to home",
}: ErrorPanelProps) {
  React.useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-20 text-center"
    >
      <span className="bg-danger/10 text-danger flex h-14 w-14 items-center justify-center rounded-full">
        <AlertTriangle aria-hidden="true" className="h-6 w-6" />
      </span>
      <h1 className="font-heading text-text text-2xl font-bold">
        Something went wrong
      </h1>
      <p className="text-text-secondary text-sm">
        This part of the page hit a snag. Trying again usually fixes it.
      </p>
      {error.digest && (
        <p className="text-muted font-mono text-xs">
          Reference: {error.digest}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <Button className="rounded-full" onClick={() => retry()}>
          <RotateCcw aria-hidden="true" className="mr-1.5 h-4 w-4" />
          Try again
        </Button>
        <Button asChild variant="secondary" className="rounded-full">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      </div>
    </div>
  );
}
