"use client";

import * as React from "react";
import {
  FAIL_CLOSED_PLATFORM_FEATURES,
  type PlatformFeatures,
} from "@/features/platform/features";

/**
 * Platform switches (admin → Platform features) for client components.
 * The root layout provides the live values. Outside the provider (tests,
 * export renders) the fail-closed defaults apply: everything off except
 * real covers, which keeps existing poster behaviour.
 */
const PlatformFeaturesContext = React.createContext<PlatformFeatures>(
  FAIL_CLOSED_PLATFORM_FEATURES
);

export function PlatformFeaturesProvider({
  features,
  children,
}: {
  features: PlatformFeatures;
  children: React.ReactNode;
}) {
  return (
    <PlatformFeaturesContext.Provider value={features}>
      {children}
    </PlatformFeaturesContext.Provider>
  );
}

export function usePlatformFeatures(): PlatformFeatures {
  return React.useContext(PlatformFeaturesContext);
}

/** Whether real catalog posters may be shown (`realCovers` switch). */
export function useRealCoversEnabled(): boolean {
  return React.useContext(PlatformFeaturesContext).realCovers;
}
