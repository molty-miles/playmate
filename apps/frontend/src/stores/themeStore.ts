"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { applyThemeTokens, type ThemeName } from "@/lib/design-tokens";

export type Theme = ThemeName;

interface ThemeStore {
  theme: Theme;
  availableThemes: ThemeName[];
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => ({
      theme: "light" as Theme,
      availableThemes: ["light", "dark"] as ThemeName[],
      setTheme: (theme) => {
        if (typeof window !== "undefined") {
          applyThemeTokens(theme);
        }
        set({ theme });
      },
      toggleTheme: () => {
        const next: Theme = get().theme === "light" ? "dark" : "light";
        if (typeof window !== "undefined") {
          applyThemeTokens(next);
        }
        set({ theme: next });
      },
    }),
    {
      name: "checkers-theme",
      onRehydrateStorage: () => (state) => {
        // Apply theme tokens after rehydration from localStorage
        if (state && typeof window !== "undefined") {
          applyThemeTokens(state.theme);
        }
      },
    }
  )
);
