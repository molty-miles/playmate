"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { Game, GameStatus } from "@onchain-checkers/shared-types";
import { useExistingSocket } from "../lib/useSocket";

interface UserStats {
  totalGames: number;
  totalWins: number;
  totalLosses: number;
  winRate: number;
  totalEarned: number;
  recentGames: Game[];
}

const ACHIEVEMENT_BADGES = [
  { id: "first_win", name: "First Victory", emoji: "🎯", requirement: 1, type: "wins" },
  { id: "winning_streak", name: "Hot Streak", emoji: "🔥", requirement: 3, type: "streak" },
  { id: "veteran", name: "Veteran Player", emoji: "⭐", requirement: 10, type: "games" },
  { id: "champion", name: "Champion", emoji: "👑", requirement: 20, type: "wins" },
  { id: "high_roller", name: "High Roller", emoji: "💎", requirement: 100, type: "earned" },
];

export function Dashboard() {
  const { address } = useAccount();
  const { socket, isConnected } = useExistingSocket();
  const [stats, setStats] = useState<UserStats>({
    totalGames: 0,
    totalWins: 0,
    totalLosses: 0,
    winRate: 0,
    totalEarned: 0,
    recentGames: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      if (!address) return;

      try {
        setIsLoading(true);
        // TODO: Fetch real data from API
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/users/${address}/stats`
        );

        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (error) {
        console.error("Error fetching stats:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, [address]);

  const getUnlockedAchievements = () => {
    return ACHIEVEMENT_BADGES.filter((badge) => {
      switch (badge.type) {
        case "wins":
          return stats.totalWins >= badge.requirement;
        case "games":
          return stats.totalGames >= badge.requirement;
        case "earned":
          return stats.totalEarned >= badge.requirement * 1_000_000; // Convert to smallest unit
        case "streak":
          // TODO: Implement streak tracking
          return false;
        default:
          return false;
      }
    });
  };

  const unlockedAchievements = getUnlockedAchievements();

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4 animate-bounce-slow">📊</div>
          <p className="text-white font-heading text-lg">Loading your stats...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Games */}
        <div className="relative overflow-hidden glass-card rounded-3xl p-6 border-2 border-game-purple-300 hover:scale-105 transition-transform">
          <div className="absolute top-0 right-0 w-20 h-20 bg-game-purple-400 rounded-full blur-2xl opacity-30 animate-pulse"></div>
          <div className="relative z-10">
            <div className="text-5xl mb-2 animate-bounce-slow">🎮</div>
            <div className="text-4xl font-display text-white mb-1">
              {stats.totalGames}
            </div>
            <div className="text-sm font-heading text-purple-200">Total Games</div>
          </div>
        </div>

        {/* Total Wins */}
        <div className="relative overflow-hidden glass-card rounded-3xl p-6 border-2 border-green-300 hover:scale-105 transition-transform">
          <div className="absolute top-0 right-0 w-20 h-20 bg-green-400 rounded-full blur-2xl opacity-30 animate-pulse"></div>
          <div className="relative z-10">
            <div className="text-5xl mb-2 animate-bounce-slow" style={{ animationDelay: '0.2s' }}>🏆</div>
            <div className="text-4xl font-display text-white mb-1">
              {stats.totalWins}
            </div>
            <div className="text-sm font-heading text-green-200">Victories</div>
          </div>
        </div>

        {/* Win Rate */}
        <div className="relative overflow-hidden glass-card rounded-3xl p-6 border-2 border-game-cyan-300 hover:scale-105 transition-transform">
          <div className="absolute top-0 right-0 w-20 h-20 bg-game-cyan-400 rounded-full blur-2xl opacity-30 animate-pulse"></div>
          <div className="relative z-10">
            <div className="text-5xl mb-2 animate-bounce-slow" style={{ animationDelay: '0.4s' }}>📊</div>
            <div className="text-4xl font-display text-white mb-1">
              {stats.totalGames > 0 ? Math.round((stats.totalWins / stats.totalGames) * 100) : 0}%
            </div>
            <div className="text-sm font-heading text-cyan-200">Win Rate</div>
          </div>
          {/* Progress bar */}
          <div className="mt-3 h-2 bg-white bg-opacity-20 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-game-cyan-400 to-blue-500 rounded-full transition-all duration-1000"
              style={{ width: `${stats.totalGames > 0 ? (stats.totalWins / stats.totalGames) * 100 : 0}%` }}
            ></div>
          </div>
        </div>

        {/* Total Earned */}
        <div className="relative overflow-hidden glass-card rounded-3xl p-6 border-2 border-game-yellow-300 hover:scale-105 transition-transform">
          <div className="absolute top-0 right-0 w-20 h-20 bg-game-yellow-400 rounded-full blur-2xl opacity-30 animate-pulse"></div>
          <div className="relative z-10">
            <div className="text-5xl mb-2 animate-bounce-slow" style={{ animationDelay: '0.6s' }}>💰</div>
            <div className="text-4xl font-display text-white mb-1">
              {(stats.totalEarned / 1_000_000).toFixed(2)}
            </div>
            <div className="text-sm font-heading text-yellow-200">USDC Earned</div>
          </div>
        </div>
      </div>

      {/* Achievement Badges */}
      <div className="relative overflow-hidden glass-card rounded-3xl p-8 border-2 border-game-pink-300">
        <div className="absolute top-0 left-0 w-32 h-32 bg-game-pink-400 rounded-full blur-3xl opacity-20 animate-float"></div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-6">
            <span className="text-5xl animate-bounce-slow">🎖️</span>
            <h2 className="text-3xl font-display text-white">Achievements</h2>
            <span className="ml-auto text-white font-heading text-lg bg-white bg-opacity-20 px-4 py-2 rounded-full">
              {unlockedAchievements.length} / {ACHIEVEMENT_BADGES.length}
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {ACHIEVEMENT_BADGES.map((badge) => {
              const isUnlocked = unlockedAchievements.some((a) => a.id === badge.id);
              return (
                <div
                  key={badge.id}
                  className={`relative group p-6 rounded-2xl border-2 transition-all ${
                    isUnlocked
                      ? "bg-gradient-to-br from-game-purple-50 to-game-pink-50 bg-opacity-10 border-game-purple-400 hover:scale-105"
                      : "bg-white bg-opacity-5 border-gray-500 opacity-40"
                  }`}
                >
                  <div className="text-center">
                    <div className={`text-5xl mb-3 ${isUnlocked ? "animate-bounce-slow" : "grayscale"}`}>
                      {badge.emoji}
                    </div>
                    <div className={`font-heading text-sm font-bold ${isUnlocked ? "text-white" : "text-gray-400"}`}>
                      {badge.name}
                    </div>
                    {isUnlocked && (
                      <div className="absolute -top-2 -right-2 w-8 h-8 bg-gradient-to-r from-green-400 to-emerald-500 rounded-full flex items-center justify-center shadow-lg animate-pulse">
                        <span className="text-white text-lg font-bold">✓</span>
                      </div>
                    )}
                  </div>
                  {/* Tooltip on hover */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <div className="bg-black text-white text-xs font-heading px-3 py-2 rounded-lg whitespace-nowrap">
                      {badge.type === "wins" && `Win ${badge.requirement} game${badge.requirement > 1 ? "s" : ""}`}
                      {badge.type === "games" && `Play ${badge.requirement} game${badge.requirement > 1 ? "s" : ""}`}
                      {badge.type === "earned" && `Earn ${badge.requirement} USDC`}
                      {badge.type === "streak" && `Win ${badge.requirement} in a row`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Games */}
      <div className="glass-card rounded-3xl p-8 border-2 border-white border-opacity-20">
        <div className="flex items-center gap-3 mb-6">
          <span className="text-5xl">📜</span>
          <h2 className="text-3xl font-display text-white">Recent Games</h2>
        </div>

        {stats.recentGames.length > 0 ? (
          <div className="space-y-3">
            {stats.recentGames.slice(0, 5).map((game, index) => {
              const isWin = game.winner_id === address;
              const opponent = game.player1_id === address ? game.player2_id : game.player1_id;

              return (
                <div
                  key={game.id}
                  className={`relative overflow-hidden p-4 rounded-2xl border-2 transition-all hover:scale-102 ${
                    isWin
                      ? "bg-gradient-to-r from-green-50 to-emerald-50 bg-opacity-10 border-green-400"
                      : "bg-gradient-to-r from-red-50 to-pink-50 bg-opacity-10 border-red-400"
                  }`}
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`text-4xl ${isWin ? "animate-bounce-slow" : ""}`}>
                        {isWin ? "🏆" : "😢"}
                      </div>
                      <div>
                        <div className="font-heading font-bold text-white text-lg">
                          {isWin ? "Victory" : "Defeat"}
                        </div>
                        <div className="text-sm text-purple-200 font-mono">
                          vs {opponent?.slice(0, 6)}...{opponent?.slice(-4)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-heading font-bold text-white text-xl">
                        {isWin ? "+" : "-"}{(Number(game.stake) / 1_000_000).toFixed(2)} USDC
                      </div>
                      <div className="text-xs text-purple-200 font-heading capitalize">
                        {game.rule_type}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="text-6xl mb-4 opacity-50">🎲</div>
            <p className="text-white font-heading text-lg mb-2">No games yet!</p>
            <p className="text-purple-200 text-sm">Start playing to see your game history</p>
          </div>
        )}
      </div>

      {/* Wallet Info Card */}
      <div className="glass-card rounded-3xl p-6 border-2 border-white border-opacity-20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-4xl">👛</span>
            <div>
              <div className="text-sm font-heading text-purple-200">Connected Wallet</div>
              <div className="font-mono text-white font-bold">
                {address ? `${address.slice(0, 8)}...${address.slice(-6)}` : "Not connected"}
              </div>
            </div>
          </div>
          <div className={`px-4 py-2 rounded-full ${isConnected ? "bg-green-400" : "bg-gray-400"} bg-opacity-20 border-2 ${isConnected ? "border-green-400" : "border-gray-400"}`}>
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${isConnected ? "bg-green-400 animate-pulse" : "bg-gray-400"}`}></div>
              <span className={`font-heading text-sm font-semibold ${isConnected ? "text-green-300" : "text-gray-300"}`}>
                {isConnected ? "Connected" : "Disconnected"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
