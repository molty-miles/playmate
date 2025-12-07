"use client";

import { useState, useEffect, useCallback } from "react";
import { useAccount } from "wagmi";
import { Game } from "@onchain-checkers/shared-types";
import { useExistingSocket } from "@/lib/useSocket";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
    TrendingUp,
    TrendingDown,
    Trophy,
    Target,
    Flame,
    Award
} from "lucide-react";

interface UserStats {
    userId?: string;
    totalGames: number;
    totalWins: number;
    totalLosses: number;
    winRate: number;
    totalEarned: number;
    currentStreak: number;
    longestStreak: number;
    recentGames: Game[];
}

const ACHIEVEMENT_BADGES = [
    { id: "first_win", name: "First Victory", description: "Win your first game", requirement: 1, type: "wins" },
    { id: "winning_streak", name: "Hot Streak", description: "Win 3 in a row", requirement: 3, type: "streak" },
    { id: "veteran", name: "Veteran Player", description: "Play 10 games", requirement: 10, type: "games" },
    { id: "champion", name: "Champion", description: "Win 20 games", requirement: 20, type: "wins" },
    { id: "high_roller", name: "High Roller", description: "Earn $100 USDC", requirement: 100, type: "earned" },
    { id: "master", name: "Master", description: "Win 50 games", requirement: 50, type: "wins" },
];

export function PerformanceStats() {
    const { address } = useAccount();
    const { socket, isConnected } = useExistingSocket();
    const [stats, setStats] = useState<UserStats>({
        totalGames: 0,
        totalWins: 0,
        totalLosses: 0,
        winRate: 0,
        totalEarned: 0,
        currentStreak: 0,
        longestStreak: 0,
        recentGames: [],
    });
    const [isLoading, setIsLoading] = useState(true);

    const fetchStats = useCallback(async () => {
        if (!address) return;

        try {
            setIsLoading(true);
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/users/${address}/stats`
            );

            if (response.ok) {
                const result = await response.json();
                const data = result.data || {};
                setStats({
                    ...stats,
                    ...data,
                    recentGames: data.recentGames || [],
                });
            }
        } catch (error) {
            console.error("Error fetching stats:", error);
        } finally {
            setIsLoading(false);
        }
    }, [address]);

    useEffect(() => {
        fetchStats();
    }, [fetchStats]);

    // Refresh stats on game_ended
    useEffect(() => {
        if (!socket || !isConnected) return;

        const handleGameEnded = () => {
            fetchStats();
        };

        socket.on("game_ended", handleGameEnded);
        return () => {
            socket.off("game_ended", handleGameEnded);
        };
    }, [socket, isConnected, fetchStats]);

    const winRate = stats.totalGames > 0
        ? Math.round((stats.totalWins / stats.totalGames) * 100)
        : 0;

    const getUnlockedAchievements = () => {
        return ACHIEVEMENT_BADGES.filter((badge) => {
            switch (badge.type) {
                case "wins":
                    return stats.totalWins >= badge.requirement;
                case "games":
                    return stats.totalGames >= badge.requirement;
                case "earned":
                    return stats.totalEarned >= badge.requirement * 1_000_000;
                case "streak":
                    return stats.longestStreak >= badge.requirement;
                default:
                    return false;
            }
        });
    };

    const unlockedAchievements = getUnlockedAchievements();

    if (isLoading) {
        return (
            <Card className="p-6">
                <div className="flex items-center justify-center py-8">
                    <div className="w-8 h-8 border-4 border-[color:var(--divider)] border-t-[color:var(--text-accent)] rounded-full animate-spin" />
                </div>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            {/* Main Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Wins */}
                <Card className="p-5 hover:scale-[1.02] transition-transform">
                    <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-green-500/20">
                            <Trophy className="w-5 h-5 text-green-500" />
                        </div>
                        <TrendingUp className="w-4 h-4 text-green-500" />
                    </div>
                    <p className="text-2xl font-bold text-[color:var(--text-primary)]">
                        {stats.totalWins}
                    </p>
                    <p className="text-xs text-[color:var(--text-muted)] uppercase tracking-wide">
                        Total Wins
                    </p>
                </Card>

                {/* Losses */}
                <Card className="p-5 hover:scale-[1.02] transition-transform">
                    <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-red-500/20">
                            <Target className="w-5 h-5 text-red-400" />
                        </div>
                        <TrendingDown className="w-4 h-4 text-red-400" />
                    </div>
                    <p className="text-2xl font-bold text-[color:var(--text-primary)]">
                        {stats.totalLosses}
                    </p>
                    <p className="text-xs text-[color:var(--text-muted)] uppercase tracking-wide">
                        Total Losses
                    </p>
                </Card>

                {/* Win Rate */}
                <Card className="p-5 hover:scale-[1.02] transition-transform">
                    <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-500/20">
                            <Target className="w-5 h-5 text-blue-400" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-[color:var(--text-primary)]">
                        {winRate}%
                    </p>
                    <p className="text-xs text-[color:var(--text-muted)] uppercase tracking-wide">
                        Win Rate
                    </p>
                    <div className="mt-2 h-1.5 rounded-full bg-[color:var(--surface-muted)] overflow-hidden">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                            style={{ width: `${winRate}%` }}
                        />
                    </div>
                </Card>

                {/* Current Streak */}
                <Card className="p-5 hover:scale-[1.02] transition-transform">
                    <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-orange-500/20">
                            <Flame className="w-5 h-5 text-orange-500" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-[color:var(--text-primary)]">
                        {stats.currentStreak}
                    </p>
                    <p className="text-xs text-[color:var(--text-muted)] uppercase tracking-wide">
                        Current Streak
                    </p>
                </Card>
            </div>

            {/* Earnings Card */}
            <Card className="p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm text-[color:var(--text-muted)] mb-1">Total Earnings</p>
                        <p className="text-3xl font-bold text-[color:var(--text-primary)]">
                            ${(stats.totalEarned / 1_000_000).toFixed(2)}
                        </p>
                        <p className="text-xs text-[color:var(--text-muted)]">USDC</p>
                    </div>
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-gradient-to-br from-purple-500/20 to-pink-500/20">
                        <svg className="w-8 h-8 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                </div>
            </Card>

            {/* Achievements */}
            <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-[color:var(--text-primary)]">
                        Achievements
                    </h3>
                    <span className="text-sm text-[color:var(--text-muted)]">
                        {unlockedAchievements.length} / {ACHIEVEMENT_BADGES.length}
                    </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {ACHIEVEMENT_BADGES.map((badge) => {
                        const isUnlocked = unlockedAchievements.some((a) => a.id === badge.id);

                        return (
                            <div
                                key={badge.id}
                                className={cn(
                                    "p-3 rounded-xl border transition-all",
                                    isUnlocked
                                        ? "bg-[color:var(--surface-elevated)] border-[color:var(--text-accent)]/30"
                                        : "bg-[color:var(--surface-muted)]/50 border-transparent opacity-50"
                                )}
                            >
                                <div className="flex items-center gap-2 mb-2">
                                    <div className={cn(
                                        "w-8 h-8 rounded-lg flex items-center justify-center",
                                        isUnlocked ? "bg-[color:var(--text-accent)]/20" : "bg-[color:var(--surface-muted)]"
                                    )}>
                                        <Award className={cn(
                                            "w-4 h-4",
                                            isUnlocked ? "text-[color:var(--text-accent)]" : "text-[color:var(--text-muted)]"
                                        )} />
                                    </div>
                                    {isUnlocked && (
                                        <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div>
                                    )}
                                </div>
                                <p className={cn(
                                    "text-sm font-medium",
                                    isUnlocked ? "text-[color:var(--text-primary)]" : "text-[color:var(--text-muted)]"
                                )}>
                                    {badge.name}
                                </p>
                                <p className="text-xs text-[color:var(--text-muted)]">
                                    {badge.description}
                                </p>
                            </div>
                        );
                    })}
                </div>
            </Card>
        </div>
    );
}
