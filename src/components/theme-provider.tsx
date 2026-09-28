"use client";

import * as React from "react";
import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
} from "next-themes";

export type AccentColor = "purple" | "cyan" | "amber" | "rose";

interface AccentContextType {
  accent: AccentColor;
  setAccent: (accent: AccentColor) => void;
}

const AccentContext = React.createContext<AccentContextType>({
  accent: "purple",
  setAccent: () => {},
});

export function useAccent() {
  return React.useContext(AccentContext);
}

function getStoredAccent(): AccentColor {
  if (typeof window === "undefined") return "purple";
  try {
    const stored = localStorage.getItem("kanon-accent") as AccentColor;
    if (stored && ["purple", "cyan", "amber", "rose"].includes(stored)) {
      return stored;
    }
  } catch {
    // ignore
  }
  return "purple";
}

function subscribeToAccent(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  const accent = React.useSyncExternalStore(
    subscribeToAccent,
    getStoredAccent,
    () => "purple" as AccentColor
  );

  const setAccent = React.useCallback((newAccent: AccentColor) => {
    try {
      localStorage.setItem("kanon-accent", newAccent);
      window.dispatchEvent(new Event("storage"));
    } catch {
      // ignore
    }
    document.documentElement.setAttribute("data-accent", newAccent);
  }, []);

  return (
    <NextThemesProvider {...props}>
      <AccentContext.Provider value={{ accent, setAccent }}>
        {children}
      </AccentContext.Provider>
    </NextThemesProvider>
  );
}
