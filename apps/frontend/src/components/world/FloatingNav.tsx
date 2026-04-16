"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gamepad2, Trophy, Radio, Sparkles, User } from "lucide-react";
import { useZone } from "@/hooks/useZone";
import { ZONE_LABELS, ZONE_ORDER } from "@/types/zone";
import type { ZoneId } from "@/types/zone";
import { cn } from "@/lib/utils";

const ZONE_ICONS: Record<ZoneId, React.ReactNode> = {
  lobby: <Gamepad2 className="w-5 h-5" />,
  tournaments: <Trophy className="w-5 h-5" />,
  live: <Radio className="w-5 h-5" />,
  practice: <Sparkles className="w-5 h-5" />,
  profile: <User className="w-5 h-5" />,
};

export function FloatingNav() {
  const { activeZone, navigateTo, isTransitioning, isInGame } = useZone();
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (isInGame) {
      setIsVisible(false);
      return;
    }
    setIsVisible(true);
  }, [isInGame]);

  useEffect(() => {
    const handleFocus = () => setIsVisible(false);
    const handleBlur = () => setIsVisible(true);

    const inputs = document.querySelectorAll("input, textarea, select");

    inputs.forEach((input) => {
      input.addEventListener("focus", handleFocus);
      input.addEventListener("blur", handleBlur);
    });

    return () => {
      inputs.forEach((input) => {
        input.removeEventListener("focus", handleFocus);
        input.removeEventListener("blur", handleBlur);
      });
    };
  }, []);

  const handleNavClick = useCallback((zone: ZoneId) => {
    if (!isTransitioning) {
      navigateTo(zone);
    }
  }, [isTransitioning, navigateTo]);

  return (
    <AnimatePresence>
      {isVisible && !isInGame && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] w-auto pointer-events-auto"
        >
          <div className="flex items-center gap-1 px-3 py-2 mx-auto bg-neo-white border-2 border-neo-black shadow-[4px_4px_0px_0px_var(--neo-black)] rounded-full">
            {ZONE_ORDER.map((zone) => {
              const isActive = activeZone === zone;

              return (
                <button
                  key={zone}
                  onClick={() => handleNavClick(zone)}
                  disabled={isTransitioning}
                  className={cn(
                    "relative flex items-center justify-center w-12 h-12 rounded-full transition-all duration-200 active:scale-95",
                    isActive
                      ? "bg-[var(--brown-primary)] text-white"
                      : "bg-transparent text-neo-black hover:bg-neo-platinum",
                    isTransitioning && "opacity-50 cursor-not-allowed"
                  )}
                  aria-label={ZONE_LABELS[zone]}
                >
                  {ZONE_ICONS[zone]}

                  {isActive && (
                    <motion.div
                      layoutId="activeNavIndicator"
                      className="absolute inset-0 rounded-full border-2 border-neo-black"
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
