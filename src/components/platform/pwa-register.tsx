"use client";

import * as React from "react";
import { usePlatformFeatures } from "@/components/ui/covers-context";

/**
 * Registers /sw.js when the `pwa` switch is on, and unregisters it when the
 * switch is off, so turning the switch off also removes it from devices.
 */
export function PwaRegister() {
  const { pwa } = usePlatformFeatures();

  React.useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    if (pwa) {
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
        .catch(() => {});
    }
  }, [pwa]);

  return null;
}
