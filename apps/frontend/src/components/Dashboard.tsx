"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAccount } from "wagmi";
import { Game, GameStatus } from "@playmate/shared-types";
import { useIsMobile } from "../hooks/useMediaQuery";
import { useExistingSocket } from "@/lib/useSocket";
import { cn, getTimeSince } from "@/lib/utils";
import { Loader2, Trophy, Star } from "lucide-react";

interface UserStats {
  userId?: string;
  totalGames: number;
  totalWins: number;
  totalLosses: number;
  winRate: number;
  totalEarned: number;
  recentGames: Game[];
}

const ACHIEVEMENT_BADGES = [
  { id: "first_win", name: "First Victory", description: "Win your first game", requirement: 1, type: "wins" },
  { id: "winning_streak", name: "Hot Streak", description: "Win 3 in a row", requirement: 3, type: "streak" },
  { id: "veteran", name: "Veteran Player", description: "Play 10 games", requirement: 10, type: "games" },
  { id: "champion", name: "Champion", description: "Win 20 games", requirement: 20, type: "wins" },
  { id: "high_roller", name: "High Roller", description: "Earn $100 USDC", requirement: 100, type: "earned" },
  { id: "perfect_game", name: "Perfect Game", description: "Win without losing a piece", requirement: 1, type: "perfect" },
];

export function Dashboard() {
  const { address } = useAccount();
  const { socket, isConnected } = useExistingSocket();
  const socketRef = useRef(socket);
  const isMobile = useIsMobile();
  const [stats, setStats] = useState<UserStats>({
    totalGames: 0,
    totalWins: 0,
    totalLosses: 0,
    winRate: 0,
    totalEarned: 0,
    recentGames: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [activeMobileTab, setActiveMobileTab] = useState<"achievements" | "recent">("achievements");

  const fetchStats = useCallback(async () => {
    if (!address) return;
    try {
      setIsLoading(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/users/${address}/stats`
      );
      if (response.ok) {
        const result = await response.json();
        const data = result.data || {
          totalGames: 0, totalWins: 0, totalLosses: 0,
          winRate: 0, totalEarned: 0, recentGames: [],
        };
        setStats({ ...data, recentGames: data.recentGames || [] });
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setIsLoading(false);
    }
  }, [address]);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  useEffect(() => { socketRef.current = socket; }, [socket]);

  useEffect(() => {
    const currentSocket = socketRef.current;
    if (!currentSocket || !isConnected) return;
    const handleGameEnded = () => fetchStats();
    currentSocket.on("game_ended", handleGameEnded);
    return () => { currentSocket.off("game_ended", handleGameEnded); };
  }, [isConnected, fetchStats]);

  const winRate = stats.totalGames > 0 ? Math.round((stats.totalWins / stats.totalGames) * 100) : 0;
  const totalEarnedAmount = stats.totalEarned / 1_000_000;
  const formattedTotalEarned =
    totalEarnedAmount >= 1000
      ? "$" + (totalEarnedAmount / 1000).toFixed(1) + "K"
      : "$" + totalEarnedAmount.toFixed(totalEarnedAmount >= 10 ? 0 : 1);

  const getAchievementProgressValue = (badge: (typeof ACHIEVEMENT_BADGES)[number]) => {
    switch (badge.type) {
      case "wins": return stats.totalWins;
      case "games": return stats.totalGames;
      case "earned": return Math.floor(stats.totalEarned / 1_000_000);
      default: return 0;
    }
  };

  const getUnlockedAchievements = () => {
    return ACHIEVEMENT_BADGES.filter((badge) => {
      switch (badge.type) {
        case "wins": return stats.totalWins >= badge.requirement;
        case "games": return stats.totalGames >= badge.requirement;
        case "earned": return stats.totalEarned >= badge.requirement * 1_000_000;
        default: return false;
      }
    });
  };

  const unlockedAchievements = getUnlockedAchievements();

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="border-2 border-neo-black bg-neo-white p-8 text-center shadow-neo">
          <Loader2 className="w-10 h-10 animate-spin mx-auto mb-4 text-neo-black" />
          <p className="font-mono font-bold text-neo-black uppercase text-xs tracking-wider">Loading stats...</p>
        </div>
      </div>
    );
  }

  const achievementsPanel = (
    <div className="border-2 border-neo-black bg-neo-white shadow-neo">
      <div className="border-b-2 border-neo-black bg-neo-platinum px-6 py-4 flex items-center justify-between">
        <h2 className="font-mono font-bold text-base uppercase tracking-wider text-neo-black">Achievements</h2>
        <span className="border-2 border-neo-black px-2 py-0.5 font-mono text-xs font-bold text-neo-black bg-neo-white">
          {unlockedAchievements.length}/{ACHIEVEMENT_BADGES.length}
        </span>
      </div>
      <div className="divide-y-2 divide-neo-black">
        {ACHIEVEMENT_BADGES.map((badge) => {
          const isUnlocked = unlockedAchievements.some((a) => a.id === badge.id);
          const progressValue = getAchievementProgressValue(badge);
          const progressLabel = `${Math.min(progressValue, badge.requirement)}/${badge.requirement}`;
          return (
            <div
              key={badge.id}
              className={cn(
                "flex items-center gap-4 p-4 transition-colors",
                isUnlocked ? "bg-neo-white hover:bg-neo-platinum" : "bg-neo-platinum/50 opacity-60"
              )}
            >
              <div className={cn(
                "w-10 h-10 border-2 border-neo-black flex items-center justify-center flex-shrink-0",
                isUnlocked ? "bg-[var(--brown-primary)]" : "bg-neo-platinum"
              )}>
                <Star className={cn("w-5 h-5", isUnlocked ? "text-white" : "text-neo-black/40")} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-mono font-bold text-sm text-neo-black uppercase truncate">{badge.name}</p>
                <p className="font-sans text-xs text-neo-black/60 mt-0.5">{badge.description}</p>
              </div>
              {isUnlocked ? (
                <div className="w-8 h-8 border-2 border-neo-black bg-[var(--success)] flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              ) : (
                <span className="font-mono text-xs font-bold text-neo-black/50 flex-shrink-0">{progressLabel}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const recentMatchesPanel = (
    <div className="border-2 border-neo-black bg-neo-white shadow-neo">
      <div className="border-b-2 border-neo-black bg-neo-platinum px-6 py-4">
        <h2 className="font-mono font-bold text-base uppercase tracking-wider text-neo-black">Recent Matches</h2>
      </div>
      {stats.recentGames.length > 0 ? (
        <div className="divide-y-2 divide-neo-black">
          {stats.recentGames.slice(0, 5).map((game) => {
            const isWin = game.winner_id === stats.userId || game.winner_id === address;
            const isDraw = !game.winner_id && game.status === GameStatus.COMPLETED;
            const opponent = game.player1_id === stats.userId || game.player1_id === address
              ? game.player2_id : game.player1_id;
            const stakeAmount = Number(game.stake) / 1_000_000;
            return (
              <div key={game.id} className="flex items-center gap-3 p-4 hover:bg-neo-platinum transition-colors">
                <div className={cn(
                  "w-10 h-10 border-2 border-neo-black flex items-center justify-center flex-shrink-0",
                  isDraw ? "bg-neo-platinum" : isWin ? "bg-[var(--success)]/20" : "bg-[var(--error)]/20"
                )}>
                  {isDraw ? (
                    <div className="w-3 h-3 border-2 border-neo-black bg-neo-black/30" />
                  ) : isWin ? (
                    <Trophy className="w-5 h-5 text-neo-black" />
                  ) : (
                    <svg className="w-5 h-5 text-neo-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-mono font-bold text-sm text-neo-black uppercase truncate">
                    vs {opponent ? `${opponent.slice(0, 6)}...` : "Unknown"}
                  </p>
                  <p className="font-sans text-xs text-neo-black/60 mt-0.5">
                    {getTimeSince(game.created_at)}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className={cn(
                    "font-mono font-bold text-sm",
                    isDraw ? "text-neo-black/50" : isWin ? "text-[var(--success)]" : "text-[var(--error)]"
                  )}>
                    {isDraw ? "$0" : isWin ? `+$${stakeAmount.toFixed(0)}` : `-$${stakeAmount.toFixed(0)}`}
                  </p>
                  <div className={cn(
                    "inline-block px-1 py-0.5 border border-neo-black text-[10px] font-bold uppercase",
                    isDraw ? "bg-neo-platinum text-neo-black" :
                    isWin ? "bg-[var(--success)]/20 text-neo-black" : "bg-[var(--error)]/20 text-neo-black"
                  )}>
                    {isDraw ? "Draw" : isWin ? "Won" : "Lost"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="w-12 h-12 border-2 border-neo-black bg-neo-platinum flex items-center justify-center mx-auto mb-3 shadow-neo-sm">
            <Trophy className="w-6 h-6 text-neo-black/40" />
          </div>
          <p className="font-mono font-bold text-neo-black uppercase text-sm">No games yet</p>
          <p className="font-sans text-xs text-neo-black/60 mt-1">Play a match to see your history</p>
        </div>
      )}
    </div>
  );

  if (isMobile) {
    return (
      <div className="space-y-4">
        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-0 border-2 border-neo-black">
          <div className="border-r-2 border-b-2 border-neo-black p-4 bg-neo-white">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-neo-black/50 mb-1">Wins</p>
            <p className="text-2xl font-black font-mono tabular-nums text-neo-black">{stats.totalWins}</p>
          </div>
          <div className="border-b-2 border-neo-black p-4 bg-neo-white">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-neo-black/50 mb-1">Losses</p>
            <p className="text-2xl font-black font-mono tabular-nums text-neo-black">{stats.totalLosses}</p>
          </div>
          <div className="border-r-2 border-neo-black p-4 bg-neo-white">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-neo-black/50 mb-1">Win Rate</p>
            <p className="text-2xl font-black font-mono tabular-nums text-neo-black">{winRate}%</p>
          </div>
          <div className="p-4 bg-[var(--brown-primary)]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/70 mb-1">Earned</p>
            <p className="text-2xl font-black font-mono tabular-nums text-white">{formattedTotalEarned}</p>
          </div>
        </div>

        {/* Tab bar */}
        <div className="flex gap-0 border-2 border-neo-black">
          <button
            type="button"
            className={cn(
              "flex-1 px-4 py-2.5 font-mono text-sm font-bold uppercase tracking-wider border-r-2 border-neo-black transition-all duration-150",
              activeMobileTab === "achievements"
                ? "bg-neo-black text-neo-white"
                : "bg-neo-white text-neo-black hover:bg-neo-platinum"
            )}
            onClick={() => setActiveMobileTab("achievements")}
          >
            Badges
          </button>
          <button
            type="button"
            className={cn(
              "flex-1 px-4 py-2.5 font-mono text-sm font-bold uppercase tracking-wider transition-all duration-150",
              activeMobileTab === "recent"
                ? "bg-neo-black text-neo-white"
                : "bg-neo-white text-neo-black hover:bg-neo-platinum"
            )}
            onClick={() => setActiveMobileTab("recent")}
          >
            Matches
          </button>
        </div>

        {activeMobileTab === "achievements" ? achievementsPanel : recentMatchesPanel}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-0 border-2 border-neo-black">
        <div className="border-r-0 border-b-2 lg:border-b-0 lg:border-r-2 border-neo-black p-6 bg-neo-white hover:-translate-y-0.5 hover:shadow-neo transition-all duration-150">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black/50 mb-3">Total Wins</p>
          <p className="text-4xl font-black font-mono tabular-nums text-neo-black">{stats.totalWins}</p>
        </div>
        <div className="border-b-2 lg:border-b-0 lg:border-r-2 border-neo-black p-6 bg-neo-white hover:-translate-y-0.5 hover:shadow-neo transition-all duration-150">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black/50 mb-3">Total Losses</p>
          <p className="text-4xl font-black font-mono tabular-nums text-neo-black">{stats.totalLosses}</p>
        </div>
        <div className="border-r-2 border-neo-black p-6 bg-neo-white hover:-translate-y-0.5 hover:shadow-neo transition-all duration-150">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black/50 mb-3">Win Rate</p>
          <p className="text-4xl font-black font-mono tabular-nums text-neo-black">{winRate}%</p>
        </div>
        <div className="p-6 bg-[var(--brown-primary)] hover:-translate-y-0.5 hover:shadow-neo transition-all duration-150">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-white/70 mb-3">Total Earnings</p>
          <p className="text-4xl font-black font-mono tabular-nums text-white">{formattedTotalEarned}</p>
        </div>
      </div>

      {/* Two Column: Achievements + Recent Matches */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {achievementsPanel}
        {recentMatchesPanel}
      </div>
    </div>
  );
}
