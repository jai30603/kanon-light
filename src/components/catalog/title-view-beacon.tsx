"use client";

import * as React from "react";

/** Today's date in UTC, matching the server's daily view buckets. */
function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Counts this title page view for Trending, once per browser per title per
 * UTC day. Rendered only while the `viewTrending` switch is on. Sends just
 * the title id; the server stores a per-title daily count and nothing else.
 */
export function TitleViewBeacon({ titleId }: { titleId: string }) {
  React.useEffect(() => {
    const key = `kl-viewed:${titleId}`;
    const today = utcDay();
    try {
      if (window.localStorage.getItem(key) === today) return;
      window.localStorage.setItem(key, today);
    } catch {
      // Private mode or storage full: still count, at most once per load.
    }
    const body = JSON.stringify({ titleId });
    const sent =
      typeof navigator.sendBeacon === "function" &&
      navigator.sendBeacon(
        "/api/views",
        new Blob([body], { type: "application/json" })
      );
    if (!sent) {
      fetch("/api/views", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  }, [titleId]);

  return null;
}
