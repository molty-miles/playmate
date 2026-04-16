"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useZoneContext } from "@/context/ZoneContext";
import { ZONES } from "@/types/zone";
import { cn } from "@/lib/utils";

interface WorldProps {
  children: React.ReactNode;
  className?: string;
}

export function World({ children, className }: WorldProps) {
  const { activeZone, isInGame, isTransitioning } = useZoneContext();
  const prefersReducedMotion = useReducedMotion();

  const currentZone = ZONES[activeZone];
  const targetX = -currentZone.x;
  const targetY = -currentZone.y;
  const targetScale = currentZone.scale;

  const duration = prefersReducedMotion ? 0 : 0.45;

  return (
    <motion.div
      className={cn("world-container pointer-events-auto", className)}
      animate={{
        x: targetX,
        y: targetY,
        scale: targetScale,
        opacity: isInGame ? 0 : 1,
      }}
      transition={{
        duration,
        ease: [0.4, 0, 0.2, 1],
      }}
      style={{
        transformOrigin: "center center",
      }}
    >
      {children}
    </motion.div>
  );
}

export function ZoneContainer({
  children,
  zoneId,
  className,
}: {
  children: React.ReactNode;
  zoneId: string;
  className?: string;
}) {
  const { activeZone } = useZoneContext();
  const isActive = activeZone === zoneId;

  return (
    <motion.div
      className={cn(
        "absolute inset-0 transition-opacity duration-300",
        isActive ? "opacity-100 z-10" : "opacity-40 z-0",
        className
      )}
      style={{
        pointerEvents: isActive ? "auto" : "none",
      }}
    >
      {children}
    </motion.div>
  );
}
