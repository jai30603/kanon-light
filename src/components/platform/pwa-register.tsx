"use client";

import * as React from "react";
import { usePlatformFeatures } from "@/components/ui/covers-context";

/**
 * Registers /sw.js when the `pwa` switch is on, and unregisters it when the
 * switch is off, so turning the switch off also removes it from devices.
 * Never in development: dev chunk names are not content-hashed, so the
 * worker's cache-first /_next/static rule would keep serving stale code.
 */
export function PwaRegister() {
  const { pwa } = usePlatformFeatures();

  React.useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    const enabled = pwa && process.env.NODE_ENV === "production";
    if (enabled) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Registration is a progressive enhancement; ignore failures.
      });
    } else {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) =>
          Promise.all(
            regs
              .filter((r) => r.active?.scriptURL.endsWith("/sw.js"))
              .map((r) => r.unregister())
          )
        )
        .then(() =>
          "caches" in window
            ? caches
                .keys()
                .then((keys) =>
                  Promise.all(
                    keys
                      .filter((k) => k.startsWith("kl-"))
                      .map((k) => caches.delete(k))
                  )
                )
            : undefined
        )
        .catch(() => {});
    }
  }, [pwa]);

  return null;
}
