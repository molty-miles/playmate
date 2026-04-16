"use client";

import { motion } from "framer-motion";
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

  if (isInGame) return null;

  return (
    <motion.nav
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.3, duration: 0.4 }}
      className="fixed bottom-0 md:bottom-6 left-0 right-0 md:left-1/2 md:-translate-x-1/2 z-50 px-4 md:px-0 pb-safe"
    >
      <div className="flex items-center justify-center gap-1 px-2 py-2 mx-auto max-w-fit bg-neo-white border-2 border-neo-black shadow-[4px_4px_0px_0px_var(--neo-black)] rounded-full">
        {ZONE_ORDER.map((zone) => {
          const isActive = activeZone === zone;
          const isDisabled = isTransitioning;

          return (
            <button
              key={zone}
              onClick={() => navigateTo(zone)}
              disabled={isDisabled}
              className={cn(
                "relative flex flex-col items-center justify-center w-12 h-12 md:w-14 md:h-14 rounded-full transition-all duration-200",
                isActive
                  ? "bg-[var(--brown-primary)] text-white"
                  : "bg-transparent text-neo-black hover:bg-neo-platinum",
                isDisabled && "opacity-50 cursor-not-allowed"
              )}
              aria-label={ZONE_LABELS[zone]}
              aria-current={isActive ? "page" : undefined}
            >
              {ZONE_ICONS[zone]}

              {isActive && (
                <motion.div
                  layoutId="activeNav"
                  className="absolute inset-0 rounded-full border-2 border-neo-black"
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              )}

              <span className="sr-only">{ZONE_LABELS[zone]}</span>
            </button>
          );
        })}
      </div>
    </motion.nav>
  );
}
