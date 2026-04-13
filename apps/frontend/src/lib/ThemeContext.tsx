"use client";

import { useEffect, type ReactNode } from "react";
import { useThemeStore, type Theme } from "@/stores/themeStore";

export type { Theme };

/**
 * ThemeProvider initializes system-preference detection and syncs with the
 * Zustand theme store. Components read/write theme via useTheme().
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme, setTheme } = useThemeStore();

  // On first mount, respect system preference if no stored value exists
  useEffect(() => {
    if (typeof window === "undefined") return;

    const prefersDark =
      window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false;

    // zustand/persist already loaded from localStorage; only fall back to
    // system preference when the persisted key is absent (i.e., the store
    // is still at the default "light" value and localStorage has nothing).
    const stored = localStorage.getItem("checkers-theme");
    if (!stored && prefersDark) {
      setTheme("dark");
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep following system preference changes when the user hasn't pinned a theme
  useEffect(() => {
    if (typeof window === "undefined") return;

    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;

    const listener = (event: MediaQueryListEvent) => {
      const stored = localStorage.getItem("checkers-theme");
      if (!stored) {
        setTheme(event.matches ? "dark" : "light");
      }
    };

    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [setTheme]);

  // Suppress unused-variable warning — `theme` drives applyThemeTokens via the store
  void theme;

  return <>{children}</>;
}

/** Drop-in replacement for the old useTheme hook — now backed by Zustand. */
export function useTheme() {
  return useThemeStore();
}
