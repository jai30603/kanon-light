"use client";

import * as React from "react";
import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
} from "next-themes";

export type AccentColor = "orange" | "purple" | "cyan" | "amber" | "rose";

interface AccentContextType {
  accent: AccentColor;
  setAccent: (accent: AccentColor) => void;
}

const AccentContext = React.createContext<AccentContextType>({
  accent: "orange",
  setAccent: () => {},
});

export function useAccent() {
  return React.useContext(AccentContext);
}

function getStoredAccent(): AccentColor {
  if (typeof window === "undefined") return "orange";
  try {
    const stored = localStorage.getItem("kanon-accent") as AccentColor;
    if (
      stored &&
      ["orange", "purple", "cyan", "amber", "rose"].includes(stored)
    ) {
      return stored;
    }
  } catch {
    // ignore
  }
  return "orange";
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
    () => "orange" as AccentColor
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
