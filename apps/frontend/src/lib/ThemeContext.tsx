"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type Theme = "retro" | "aqua";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const normalizeTheme = (value: string | null): Theme | null => {
  if (!value) return null;
  if (value === "retro" || value === "aqua") {
    return value;
  }

  if (value === "maple") {
    return "retro";
  }

  if (value === "purple") {
    return "aqua";
  }

  return null;
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("retro");

  useEffect(() => {
    const savedTheme = normalizeTheme(localStorage.getItem("checkers-theme"));
    if (savedTheme) {
      setThemeState(savedTheme);
      localStorage.setItem("checkers-theme", savedTheme);
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("checkers-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === "retro" ? "aqua" : "retro"));
  };

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
