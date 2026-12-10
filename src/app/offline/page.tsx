import type { Metadata } from "next";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline — Kanon Light",
  robots: { index: false, follow: false },
};

/** Shown by the service worker when a page can't load without a network. */
export default function OfflinePage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-24 text-center">
      <span className="bg-accent-soft text-accent-fg flex h-14 w-14 items-center justify-center rounded-full">
        <WifiOff aria-hidden="true" className="h-6 w-6" />
      </span>
      <h1 className="font-heading text-text text-2xl font-bold">
        You&apos;re offline
      </h1>
      <p className="text-text-secondary text-sm">
        Kanon Light needs a connection to load new pages. Check your connection,
        then pull to refresh or reopen the app.
      </p>
    </div>
  );
}
