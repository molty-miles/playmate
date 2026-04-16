"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Gamepad2, Trophy, Radio, Sparkles, User, X, Command } from "lucide-react";
import { useZone } from "@/hooks/useZone";
import { cn } from "@/lib/utils";
import type { ZoneId } from "@/types/zone";

interface QuickAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  zone: ZoneId;
  keywords: string[];
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    id: "play",
    label: "Go to Play",
    icon: <Gamepad2 className="w-4 h-4" />,
    zone: "lobby",
    keywords: ["play", "lobby", "match", "game", "competitive"],
  },
  {
    id: "tournaments",
    label: "Go to Tournaments",
    icon: <Trophy className="w-4 h-4" />,
    zone: "tournaments",
    keywords: ["tournament", "tournaments", "compete", "prize"],
  },
  {
    id: "live",
    label: "Go to Live",
    icon: <Radio className="w-4 h-4" />,
    zone: "live",
    keywords: ["live", "watch", "active", "stream"],
  },
  {
    id: "practice",
    label: "Go to Practice",
    icon: <Sparkles className="w-4 h-4" />,
    zone: "practice",
    keywords: ["practice", "ai", "train", "learn", "easy", "medium", "hard"],
  },
  {
    id: "profile",
    label: "Go to Account",
    icon: <User className="w-4 h-4" />,
    zone: "profile",
    keywords: ["account", "profile", "wallet", "settings", "history"],
  },
];

export function CommandBar() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { navigateTo, isInGame } = useZone();

  const filteredActions = QUICK_ACTIONS.filter((action) =>
    query.length === 0 ||
    action.label.toLowerCase().includes(query.toLowerCase()) ||
    action.keywords.some((kw) => kw.toLowerCase().includes(query.toLowerCase()))
  );

  const handleOpen = useCallback(() => {
    if (!isInGame) {
      setIsOpen(true);
      setQuery("");
      setSelectedIndex(0);
    }
  }, [isInGame]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    setQuery("");
  }, []);

  const handleSelect = useCallback((zone: ZoneId) => {
    navigateTo(zone);
    handleClose();
  }, [navigateTo, handleClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isTextInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

      if (e.key === "/" && !isOpen && !isInGame && !isTextInput) {
        e.preventDefault();
        handleOpen();
      }
      if (e.key === "Escape" && isOpen) {
        handleClose();
      }
      if (e.key === "ArrowDown" && isOpen) {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filteredActions.length - 1));
      }
      if (e.key === "ArrowUp" && isOpen) {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      }
      if (e.key === "Enter" && isOpen && filteredActions.length > 0) {
        e.preventDefault();
        handleSelect(filteredActions[selectedIndex].zone);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isInGame, handleOpen, handleClose, filteredActions, selectedIndex, handleSelect]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  return (
    <>
      <motion.button
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.5 }}
        onClick={handleOpen}
        className="fixed bottom-20 right-4 md:right-6 z-50 flex items-center gap-2 px-3 py-2 border-2 border-neo-black bg-neo-white shadow-[3px_3px_0px_0px_var(--neo-black)] hover:shadow-[4px_4px_0px_0px_var(--neo-black)] transition-shadow font-mono text-xs"
      >
        <Command className="w-4 h-4" />
        <span className="hidden md:inline">Command</span>
        <kbd className="ml-1 px-1.5 py-0.5 bg-neo-platinum border border-neo-black text-[10px]">/</kbd>
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
              className="fixed inset-0 z-[60] bg-neo-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="fixed top-[20%] left-1/2 -translate-x-1/2 z-[70] w-full max-w-lg mx-4"
            >
              <div className="border-2 border-neo-black bg-neo-white shadow-[6px_6px_0px_0px_var(--neo-black)] overflow-hidden">
                <div className="flex items-center gap-3 p-4 border-b-2 border-neo-black">
                  <Search className="w-5 h-5 text-neo-black/50" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search zones or type a command..."
                    className="flex-1 bg-transparent font-mono text-base outline-none placeholder:text-neo-black/30"
                    autoFocus
                  />
                  <button
                    onClick={handleClose}
                    className="p-1 hover:bg-neo-platinum transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="max-h-[300px] overflow-auto">
                  {filteredActions.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="font-mono text-sm text-neo-black/50">No results found</p>
                    </div>
                  ) : (
                    filteredActions.map((action, index) => (
                      <motion.button
                        key={action.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: index * 0.03 }}
                        onClick={() => handleSelect(action.zone)}
                        className={cn(
                          "w-full flex items-center gap-3 px-4 py-3 text-left transition-colors",
                          index === selectedIndex ? "bg-neo-platinum" : "hover:bg-neo-platinum/50"
                        )}
                      >
                        <div className="flex h-8 w-8 items-center justify-center border border-neo-black bg-neo-white">
                          {action.icon}
                        </div>
                        <span className="font-mono text-sm font-medium">{action.label}</span>
                      </motion.button>
                    ))
                  )}
                </div>

                <div className="flex items-center gap-4 px-4 py-2 border-t-2 border-neo-black bg-neo-platinum text-[10px] font-mono text-neo-black/50">
                  <span>↑↓ navigate</span>
                  <span>↵ select</span>
                  <span>esc close</span>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
