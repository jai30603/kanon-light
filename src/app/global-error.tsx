"use client";

import "./globals.css";

/**
 * Last-resort boundary for errors in the root layout. Renders its own
 * document (no app shell), dark by default like the app.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-background text-text flex min-h-screen items-center justify-center p-6 font-sans">
        <title>Something went wrong — Kanon Light</title>
        <main role="alert" className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-bold">Kanon Light hit a snag</h1>
          <p className="text-text-secondary text-sm">
            Something went wrong while loading the app. Trying again usually
            fixes it.
          </p>
          {error.digest && (
            <p className="text-muted font-mono text-xs">
              Reference: {error.digest}
            </p>
          )}
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => retry()}
              className="bg-primary text-primary-foreground focus-visible:ring-ring rounded-full px-5 py-2 text-sm font-semibold focus:outline-none focus-visible:ring-2"
            >
              Try again
            </button>
            {/* A plain anchor: the router may be unavailable here. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="border-border text-text focus-visible:ring-ring rounded-full border px-5 py-2 text-sm font-semibold focus:outline-none focus-visible:ring-2"
            >
              Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
