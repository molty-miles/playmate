"use client";

import { useEffect } from "react";
import { useZoneContext } from "@/context/ZoneContext";
import type { ZoneId } from "@/types/zone";

export function useHashSync() {
  const { setActiveZone, isInGame, canNavigate } = useZoneContext();

  useEffect(() => {
    if (typeof window === "undefined" || isInGame) return;

    const handleHashChange = () => {
      const hash = window.location.hash;
      const zone = hash.replace("#", "") as ZoneId;

      if (["lobby", "tournaments", "live", "practice", "profile"].includes(zone)) {
        if (canNavigate()) {
          setActiveZone(zone);
        }
      }
    };

    window.addEventListener("hashchange", handleHashChange);

    const initialHash = window.location.hash;
    if (initialHash) {
      handleHashChange();
    }

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, [setActiveZone, isInGame, canNavigate]);
}

export function useUpdateHash(zone: ZoneId) {
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (window.location.hash !== `#${zone}`) {
      window.history.pushState(null, "", `#${zone}`);
    }
  }, [zone]);
}
