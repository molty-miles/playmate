"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAccount } from "wagmi";
import { Game, GameStatus, GameType } from "@playmate/shared-types";
import { useExistingSocket } from "@/lib/useSocket";
import { useQuery } from "@tanstack/react-query";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { cn, getTimeSince } from "@/lib/utils";
import { formatDateTime24h } from "@/lib/dateTime";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  Users, Trophy, Clock, Coins, Loader2, Calendar, Gamepad2,
  RefreshCw, Radio, TrendingUp, Activity
} from "lucide-react";
import { ZONE_LABELS } from "@/types/zone";

interface Tournament {
  id: string;
  name: string;
  status: "registration" | "running" | "finalized" | "completed" | "cancelled";
  maxPlayers: number;
  playerCount: number;
  entryFee: string;
  prizePool: string;
  startTime: string | null;
  gameType?: string;
}

interface ActivityEvent {
  id: string;
  type: "game_created" | "game_joined" | "tournament_started" | "tournament_filled" | "match_completed";
  message: string;
  timestamp: Date;
  metadata?: any;
}

function AnimatedNumber({ value, duration = 0.5 }: { value: number; duration?: number }) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const diff = value - displayValue;
    if (diff === 0) return;

    const steps = 20;
    const stepValue = diff / steps;
    const stepDuration = (duration * 1000) / steps;
    let current = 0;

    const interval = setInterval(() => {
      current++;
      if (current >= steps) {
        setDisplayValue(value);
        clearInterval(interval);
      } else {
        setDisplayValue(prev => prev + stepValue);
      }
    }, stepDuration);

    return () => clearInterval(interval);
  }, [value, duration]);

  return <span>{Math.round(displayValue)}</span>;
}

function ActivityFeed({ events }: { events: ActivityEvent[] }) {
  return (
    <div className="h-full flex flex-col border-2 border-neo-black bg-neo-white">
      <div className="flex items-center gap-2 px-4 py-3 border-b-2 border-neo-black bg-neo-platinum">
        <Activity className="w-4 h-4" />
        <span className="font-mono text-xs font-bold uppercase">Activity</span>
      </div>
      <div className="flex-1 overflow-auto">
        <AnimatePresence mode="popLayout">
          {events.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center h-full p-4 text-center"
            >
              <Radio className="w-8 h-8 text-neo-black/30 mb-2" />
              <p className="text-xs font-mono text-neo-black/50">No recent activity</p>
            </motion.div>
          ) : (
            events.map((event, index) => (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                className="px-4 py-3 border-b border-neo-black/10 hover:bg-neo-platinum/50 transition-colors"
              >
                <p className="text-xs font-mono text-neo-black">{event.message}</p>
                <p className="text-[10px] text-neo-black/40 mt-1">
                  {getTimeSince(event.timestamp.toISOString())}
                </p>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function StatsPanel({ stats }: {
  stats: { pendingPvP: number; openTournaments: number; totalStaked: number }
}) {
  return (
    <div className="space-y-4">
      <div className="border-2 border-neo-black bg-neo-white p-4 shadow-[4px_4px_0px_0px_var(--neo-black)]">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neo-black/50">PvP Matches</p>
          <div className="flex h-8 w-8 items-center justify-center border-2 border-neo-black bg-[var(--info)]/20">
            <Gamepad2 className="h-4 w-4 text-neo-black" />
          </div>
        </div>
        <p className="text-4xl font-black font-mono tabular-nums text-neo-black leading-none">
          <AnimatedNumber value={stats.pendingPvP} />
        </p>
        <div className="flex items-center gap-1.5 mt-2 text-[10px] text-neo-black/50 uppercase font-bold">
          <motion.span
            className="h-2 w-2 bg-[var(--info)] border border-neo-black"
            animate={{ scale: [1, 1.2, 1], opacity: [0.8, 1, 0.8] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
          Awaiting opponents
        </div>
      </div>

      <div className="border-2 border-neo-black bg-neo-white p-4 shadow-[4px_4px_0px_0px_var(--neo-black)]">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neo-black/50">Tournaments</p>
          <div className="flex h-8 w-8 items-center justify-center border-2 border-neo-black bg-[var(--brown-primary)]">
            <Trophy className="h-4 w-4 text-white" />
          </div>
        </div>
        <p className="text-4xl font-black font-mono tabular-nums text-neo-black leading-none">
          <AnimatedNumber value={stats.openTournaments} />
        </p>
        <div className="flex items-center gap-1.5 mt-2 text-[10px] text-neo-black/50 uppercase font-bold">
          <span className="h-2 w-2 bg-[var(--warning)] border border-neo-black" />
          Registration open
        </div>
      </div>

      <div className="border-2 border-neo-black bg-neo-white p-4 shadow-[4px_4px_0px_0px_var(--neo-black)]">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neo-black/50">Total Staked</p>
          <div className="flex h-8 w-8 items-center justify-center border-2 border-neo-black bg-[var(--success)]/20">
            <Coins className="h-4 w-4 text-neo-black" />
          </div>
        </div>
        <p className="text-4xl font-black font-mono tabular-nums text-neo-black leading-none">
          $<AnimatedNumber value={stats.totalStaked / 1_000_000} />
        </p>
        <div className="text-[10px] uppercase tracking-wider text-neo-black/50 font-bold mt-2">
          USDC in PvP matches
        </div>
      </div>
    </div>
  );
}

function PvPMatchCard({ game, onJoin }: { game: Game; onJoin: (id: string) => void }) {
  const player1Short = game.player1_id ? `${game.player1_id.slice(0, 6)}...${game.player1_id.slice(-4)}` : "Unknown";
  const isCheckers = game.game_type === GameType.CHECKERS;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.01, boxShadow: "0 4px 20px rgba(0,0,0,0.1)" }}
      className="border-2 border-neo-black bg-neo-white p-4 transition-shadow"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between font-mono">
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center md:gap-6">
          <div className="flex items-center gap-3">
            <div className={cn(
              "flex h-10 w-10 items-center justify-center border-2 border-neo-black",
              isCheckers ? "bg-[var(--warning)]/20" : "bg-[var(--info)]/20"
            )}>
              <span className="text-lg">{isCheckers ? "⚫" : "♟️"}</span>
            </div>
            <div>
              <p className="text-sm font-bold uppercase text-neo-black">{isCheckers ? "Checkers" : "Chess"}</p>
              {isCheckers && game.rule_type && (
                <p className="text-xs text-neo-black/60 uppercase">{game.rule_type}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 border-2 border-neo-black bg-neo-black text-neo-white flex items-center justify-center text-xs font-bold">H</div>
            <div>
              <span className="text-sm font-bold text-neo-black uppercase">{player1Short}</span>
              <p className="text-xs text-neo-black/50 uppercase">Host</p>
            </div>
          </div>
        </div>
        <div className="flex w-full flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4 md:w-auto">
          <div className="text-left sm:text-right">
            <p className="text-lg font-bold font-mono tabular-nums text-neo-black sm:text-xl">
              ${(Number(game.stake) / 1_000_000).toFixed(2)}
            </p>
            <p className="text-xs uppercase tracking-wide text-neo-black/50">USDC Stake</p>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onJoin(game.id)}
            className="w-full px-5 sm:w-auto h-10 text-xs bg-[var(--brown-primary)] text-white border-2 border-neo-black font-bold hover:bg-[var(--brown-hover)]"
          >
            JOIN
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}

export function LiveZone({ zoneId }: { zoneId: string }) {
  const { socket, isConnected } = useExistingSocket();
  const socketRef = useRef(socket);
  const [games, setGames] = useState<Game[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [stats, setStats] = useState({ pendingPvP: 0, openTournaments: 0, totalStaked: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const gamesParentRef = useRef<HTMLDivElement>(null);

  const updateGames = useCallback((gamesList: Game[]) => {
    const pendingGames = gamesList.filter(
      (g) => g.status === GameStatus.WAITING && g.matchmaking_type === "auto" && !g.player2_id
    );
    setGames(pendingGames);

    const totalStaked = pendingGames.reduce((sum, gameItem) => sum + Number(gameItem.stake), 0);
    setStats(prev => ({ ...prev, pendingPvP: pendingGames.length, totalStaked }));

    pendingGames.slice(0, 3).forEach(game => {
      setActivities(prev => [{
        id: `game-${game.id}-${Date.now()}`,
        type: "game_created",
        message: `New ${game.game_type === GameType.CHECKERS ? "Checkers" : "Chess"} match created • $${Number(game.stake) / 1_000_000} stake`,
        timestamp: new Date()
      } as ActivityEvent, ...prev].slice(0, 20));
    });
  }, []);

  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  const { data: fetchedGames } = useQuery({
    queryKey: ['active-games'],
    queryFn: async () => {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/games/active`);
      if (!response.ok) return [];
      const data = await response.json();
      return (data?.data?.games ?? []) as Game[];
    },
    refetchInterval: 30000,
  });

  const { data: fetchedTournaments } = useQuery({
    queryKey: ['open-tournaments'],
    queryFn: async () => {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/tournaments?status=registration`);
      if (!response.ok) return [];
      const data = await response.json();
      return (data?.data ?? []) as Tournament[];
    },
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (fetchedGames) {
      updateGames(fetchedGames);
      setIsLoading(false);
    }
  }, [fetchedGames, updateGames]);

  useEffect(() => {
    if (fetchedTournaments) {
      setTournaments(fetchedTournaments);
      setStats(prev => ({ ...prev, openTournaments: fetchedTournaments.length }));
    }
  }, [fetchedTournaments]);

  useEffect(() => {
    const currentSocket = socketRef.current;
    if (!currentSocket || !isConnected) return;

    const handleSnapshot = (payload: { games: Game[] }) => {
      updateGames(payload?.games ?? []);
    };

    currentSocket.on("active_games_snapshot", handleSnapshot);
    return () => { currentSocket.off("active_games_snapshot", handleSnapshot); };
  }, [isConnected, updateGames]);

  const gamesVirtualizer = useVirtualizer({
    count: games.length,
    getScrollElement: () => gamesParentRef.current,
    estimateSize: () => 120,
    overscan: 5,
  });

  const handleJoinGame = (gameId: string) => {
    setActivities(prev => [{
      id: `joined-${gameId}-${Date.now()}`,
      type: "game_joined",
      message: "You joined a match",
      timestamp: new Date()
    } as ActivityEvent, ...prev].slice(0, 20));
  };

  return (
    <div className="w-full h-full overflow-auto">
      <div className="p-4 md:p-6">
        <div className="flex items-center gap-2 mb-6">
          <Radio className="w-6 h-6 text-[var(--brown-primary)]" />
          <h2 className="text-lg font-bold uppercase tracking-wider">
            {ZONE_LABELS.live}
          </h2>
          <motion.div
            className="ml-2 h-2 w-2 rounded-full bg-[var(--success)]"
            animate={{ scale: [1, 1.3, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 h-[calc(100vh-200px)]">
            <ActivityFeed events={activities} />
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="border-2 border-neo-black bg-neo-white">
              <div className="flex items-center justify-between px-4 py-3 border-b-2 border-neo-black bg-neo-platinum">
                <p className="text-xs font-bold uppercase">
                  {games.length > 0 ? `${games.length} MATCH${games.length > 1 ? 'ES' : ''} WAITING` : "NO PENDING MATCHES"}
                </p>
                <div className="flex items-center gap-2">
                  <span className={cn("h-2 w-2 border border-neo-black", isConnected ? "bg-[var(--success)] animate-pulse" : "bg-[var(--warning)]")} />
                  <span className="text-[10px] font-bold uppercase">{isConnected ? "LIVE" : "SYNCING"}</span>
                </div>
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center py-12 border-2 border-dashed border-neo-black bg-neo-white m-4">
                  <Loader2 className="h-8 w-8 animate-spin text-neo-black" />
                </div>
              ) : games.length > 0 ? (
                <div ref={gamesParentRef} className="max-h-[500px] overflow-auto p-4 space-y-3">
                  {games.map((game) => (
                    <PvPMatchCard key={game.id} game={game} onJoin={handleJoinGame} />
                  ))}
                </div>
              ) : (
                <div className="m-4 p-8 text-center border-2 border-dashed border-neo-black">
                  <Gamepad2 className="h-12 w-12 mx-auto text-neo-black/30 mb-2" />
                  <p className="text-sm font-bold uppercase">No Pending Matches</p>
                  <p className="text-xs text-neo-black/50 mt-1">Create a new match or check back soon</p>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-3">
            <StatsPanel stats={stats} />
          </div>
        </div>
      </div>
    </div>
  );
}
