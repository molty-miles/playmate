export type ZoneId = "lobby" | "tournaments" | "live" | "practice" | "profile";

export interface ZoneConfig {
  id: ZoneId;
  x: number;
  y: number;
  scale: number;
  preload: boolean;
}

export const ZONES: Record<ZoneId, ZoneConfig> = {
  lobby: { id: "lobby", x: 0, y: 0, scale: 1, preload: true },
  tournaments: { id: "tournaments", x: 0, y: -900, scale: 0.92, preload: true },
  live: { id: "live", x: 900, y: 0, scale: 0.92, preload: true },
  practice: { id: "practice", x: -900, y: 0, scale: 0.92, preload: true },
  profile: { id: "profile", x: 0, y: 900, scale: 0.96, preload: false },
};

export const ZONE_HASH_MAP: Record<string, ZoneId> = {
  "#lobby": "lobby",
  "#tournaments": "tournaments",
  "#live": "live",
  "#practice": "practice",
  "#profile": "profile",
  lobby: "lobby",
  tournaments: "tournaments",
  live: "live",
  practice: "practice",
  profile: "profile",
};

export const ZONE_LABELS: Record<ZoneId, string> = {
  lobby: "Play",
  tournaments: "Tournaments",
  live: "Live",
  practice: "Practice",
  profile: "Account",
};

export const ZONE_ORDER: ZoneId[] = ["lobby", "tournaments", "live", "practice", "profile"];
