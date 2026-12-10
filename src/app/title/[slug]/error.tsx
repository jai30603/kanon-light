"use client";

import { ErrorPanel } from "@/components/platform/error-panel";

export default function TitleError({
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
      backHref="/browse"
      backLabel="Browse titles"
    />
  );
}
