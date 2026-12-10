"use client";

import { ErrorPanel } from "@/components/platform/error-panel";

export default function KanongramError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <ErrorPanel
      error={error}
      retry={retry}
      backHref="/kanongram"
      backLabel="Back to Kanongram"
    />
  );
}
